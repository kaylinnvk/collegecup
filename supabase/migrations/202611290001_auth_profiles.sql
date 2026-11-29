begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles
  add column requested_college_id uuid references public.colleges(id) on delete restrict,
  add column affiliation_requested_at timestamptz,
  add column version integer not null default 1 check (version > 0),
  add constraint profiles_pending_pair check
    ((requested_college_id is null) = (affiliation_requested_at is null)),
  -- Preserve unreviewed historical rows. New and changed rows must satisfy the pair.
  add constraint profiles_verified_pair check
    ((college_id is null) = (affiliation_verified_at is null)) not valid;

create index profiles_pending_affiliation on public.profiles(affiliation_requested_at, id)
  where requested_college_id is not null;

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  request_id uuid,
  request_fingerprint text,
  changes jsonb not null default '{}',
  response_snapshot jsonb,
  created_at timestamptz not null default now(),
  unique(actor_id, action, request_id),
  check ((request_id is null) = (request_fingerprint is null)),
  check (actor_id is not null or action = 'bootstrap_first_admin')
);
create index admin_audit_entity on public.admin_audit_log(entity_type, entity_id, created_at desc);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;

create function private.provision_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name, role)
    values (new.id, 'Student', 'student')
    on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.provision_profile() from public, anon, authenticated;
create trigger collegecup_provision_profile after insert on auth.users
  for each row execute function private.provision_profile();
insert into public.profiles(id, display_name, role)
  select id, 'Student', 'student' from auth.users on conflict (id) do nothing;

drop policy "users update safe profile" on public.profiles;
drop policy "users read own profile" on public.profiles;
revoke all on public.profiles from public, anon, authenticated;
revoke update(display_name, updated_at) on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
create policy "authenticated reads own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));

-- Keep generic event data and public approved reads. Legacy browser mutations are
-- deferred with the organizer workflow for this MVP.
revoke insert, update, delete, truncate on public.events, public.registrations, public.attendance,
  public.results, public.point_transactions from public, anon, authenticated;
revoke update(status, updated_at) on public.registrations from public, anon, authenticated;
revoke execute on function public.award_points(uuid,uuid,uuid,uuid,integer,text,text,uuid,jsonb)
  from public, anon, authenticated;
revoke execute on function public.is_event_organizer(uuid) from public, anon, authenticated;
revoke execute on function public.is_admin() from anon;
grant select on public.colleges, public.seasons, public.events, public.badges to anon, authenticated;
grant select on public.registrations, public.attendance, public.results,
  public.point_transactions, public.user_badges to authenticated;

drop policy "public read approved events" on public.events;
drop policy "organizers create events" on public.events;
drop policy "organizers update own draft events" on public.events;
create policy "read approved events" on public.events for select to anon, authenticated
  using (status = 'approved');
create policy "admins read events" on public.events for select to authenticated
  using ((select public.is_admin()));

drop policy "students read own registrations" on public.registrations;
drop policy "students register themselves" on public.registrations;
drop policy "students cancel own registrations" on public.registrations;
create policy "read own registrations or admin" on public.registrations for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy "organizers read event attendance" on public.attendance;
drop policy "organizers verify attendance" on public.attendance;
create policy "admins read attendance" on public.attendance for select to authenticated
  using ((select public.is_admin()));

drop policy "result visibility" on public.results;
drop policy "organizers submit pending results" on public.results;
create policy "read own linked results or admin" on public.results for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.registrations as r
    where r.id = results.registration_id and r.event_id = results.event_id
      and r.user_id = (select auth.uid())
  ));

-- Serialize privileged changes against role changes. All client write entry
-- points delegate to this private implementation and use fixed actions.
create function private.mutate_profile(
  p_action text, p_target uuid, p_expected_version integer, p_request_id uuid, p_input jsonb
) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  member public.profiles;
  receipt public.admin_audit_log;
  fingerprint text;
  details jsonb;
  college uuid;
  decision text;
  reason text;
  next_role public.app_role;
  name text;
begin
  if actor is null then raise sqlstate 'PT401'; end if;
  if p_action = 'update_user_role' then
    perform pg_catalog.pg_advisory_xact_lock(981162, 1);
  else
    perform pg_catalog.pg_advisory_xact_lock_shared(981162, 1);
  end if;
  if p_action in ('verify_college_affiliation', 'update_user_role') then
    if not public.is_admin() or actor = p_target then raise sqlstate 'PT403'; end if;
  elsif actor is distinct from p_target then
    raise sqlstate 'PT403';
  end if;
  if p_target is null or p_request_id is null or coalesce(p_expected_version, 0) < 1 then
    raise sqlstate 'PT422';
  end if;

  fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    jsonb_build_array(p_target, p_expected_version, p_input)::text, 'UTF8')), 'hex');
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || ':' || p_action || ':' || p_request_id::text, 0));
  select * into receipt from public.admin_audit_log
    where actor_id = actor and action = p_action and request_id = p_request_id;
  if found then
    if receipt.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return pg_catalog.jsonb_populate_record(null::public.profiles, receipt.response_snapshot);
  end if;

  select * into member from public.profiles where id = p_target for update;
  if not found then raise sqlstate 'PT404'; end if;
  if member.version <> p_expected_version then raise sqlstate 'PT409'; end if;
  -- Existing incomplete verification rows need operator reconciliation. They
  -- never become verified merely by editing a profile or requesting a college.
  if (member.college_id is null) <> (member.affiliation_verified_at is null)
    and p_action <> 'verify_college_affiliation' then
    raise sqlstate 'PT409';
  end if;

  case p_action
    when 'update_profile' then
      name := pg_catalog.btrim(p_input->>'display_name');
      if name is null or char_length(name) not between 1 and 80 or name ~ '[[:cntrl:]]' then
        raise sqlstate 'PT422';
      end if;
      member.display_name := name;
      details := jsonb_build_object('display_name_changed', true);
    when 'request_affiliation' then
      college := (p_input->>'college_id')::uuid;
      if college is null then raise sqlstate 'PT422'; end if;
      if not exists (select 1 from public.colleges where id = college) then raise sqlstate 'PT404'; end if;
      if college = member.college_id or college = member.requested_college_id then raise sqlstate 'PT409'; end if;
      member.requested_college_id := college;
      member.affiliation_requested_at := statement_timestamp();
      details := jsonb_build_object('requested_college_id', college);
    when 'verify_college_affiliation' then
      college := (p_input->>'college_id')::uuid;
      decision := p_input->>'decision';
      reason := pg_catalog.btrim(p_input->>'reason');
      if college is null or decision is null or decision not in ('approve', 'reject')
        or reason is null or char_length(reason) not between 1 and 300 then raise sqlstate 'PT422'; end if;
      if college is distinct from member.requested_college_id then raise sqlstate 'PT409'; end if;
      if decision = 'approve' then
        member.college_id := college;
        member.affiliation_verified_at := statement_timestamp();
      elsif (member.college_id is null) <> (member.affiliation_verified_at is null) then
        raise sqlstate 'PT409';
      end if;
      member.requested_college_id := null;
      member.affiliation_requested_at := null;
      details := jsonb_build_object('college_id', college, 'decision', decision, 'reason', reason);
    when 'update_user_role' then
      next_role := (p_input->>'role')::public.app_role;
      reason := pg_catalog.btrim(p_input->>'reason');
      if next_role is null or reason is null or char_length(reason) not between 1 and 300 then
        raise sqlstate 'PT422';
      end if;
      if member.role = next_role then raise sqlstate 'PT409'; end if;
      details := jsonb_build_object('old_role', member.role, 'new_role', next_role, 'reason', reason);
      member.role := next_role;
    else
      raise sqlstate 'PT422';
  end case;

  update public.profiles set display_name = member.display_name, role = member.role,
      college_id = member.college_id, affiliation_verified_at = member.affiliation_verified_at,
      requested_college_id = member.requested_college_id,
      affiliation_requested_at = member.affiliation_requested_at,
      updated_at = statement_timestamp(), version = member.version + 1
    where id = p_target returning * into member;
  insert into public.admin_audit_log(actor_id, action, entity_type, entity_id, request_id,
      request_fingerprint, changes, response_snapshot)
    values (actor, p_action, 'profile', p_target, p_request_id, fingerprint, details, to_jsonb(member));
  return member;
end;
$$;
revoke all on function private.mutate_profile(text, uuid, integer, uuid, jsonb) from public, anon, authenticated;

create function public.update_profile(p_id uuid, p_expected_version integer, p_request_id uuid, p_display_name text)
returns public.profiles language sql security definer set search_path = '' as $$
  select private.mutate_profile('update_profile', p_id, p_expected_version, p_request_id,
    jsonb_build_object('display_name', p_display_name))
$$;
create function public.request_affiliation(p_id uuid, p_expected_version integer, p_request_id uuid, p_college_id uuid)
returns public.profiles language sql security definer set search_path = '' as $$
  select private.mutate_profile('request_affiliation', p_id, p_expected_version, p_request_id,
    jsonb_build_object('college_id', p_college_id))
$$;
create function public.verify_college_affiliation(p_id uuid, p_expected_version integer, p_request_id uuid,
  p_college_id uuid, p_decision text, p_reason text)
returns public.profiles language sql security definer set search_path = '' as $$
  select private.mutate_profile('verify_college_affiliation', p_id, p_expected_version, p_request_id,
    jsonb_build_object('college_id', p_college_id, 'decision', p_decision, 'reason', p_reason))
$$;
create function public.update_user_role(p_id uuid, p_expected_version integer, p_request_id uuid,
  p_role public.app_role, p_reason text)
returns public.profiles language sql security definer set search_path = '' as $$
  select private.mutate_profile('update_user_role', p_id, p_expected_version, p_request_id,
    jsonb_build_object('role', p_role, 'reason', p_reason))
$$;

create function public.list_pending_affiliations(p_limit integer default 25,
  p_after_at timestamptz default null, p_after_id uuid default null)
returns setof public.profiles language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise sqlstate 'PT401'; end if;
  if not public.is_admin() then raise sqlstate 'PT403'; end if;
  if p_limit is null or p_limit not between 1 and 100
    or (p_after_at is null) <> (p_after_id is null) then raise sqlstate 'PT422'; end if;
  return query select p.* from public.profiles as p where p.requested_college_id is not null
    and p.id <> auth.uid()
    and (p_after_at is null or (p.affiliation_requested_at, p.id) > (p_after_at, p_after_id))
    order by p.affiliation_requested_at, p.id limit p_limit;
end;
$$;

create function public.list_users(p_limit integer default 25, p_after_id uuid default null,
  p_role public.app_role default null, p_pending_affiliation boolean default null)
returns setof public.profiles language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise sqlstate 'PT401'; end if;
  if not public.is_admin() then raise sqlstate 'PT403'; end if;
  if p_limit is null or p_limit not between 1 and 100 then raise sqlstate 'PT422'; end if;
  return query select p.* from public.profiles as p
    where (p_after_id is null or p.id > p_after_id)
      and (p_role is null or p.role = p_role)
      and (p_pending_affiliation is null or (p.requested_college_id is not null) = p_pending_affiliation)
    order by p.id limit p_limit;
end;
$$;

revoke all on function public.update_profile(uuid, integer, uuid, text),
  public.request_affiliation(uuid, integer, uuid, uuid),
  public.verify_college_affiliation(uuid, integer, uuid, uuid, text, text),
  public.update_user_role(uuid, integer, uuid, public.app_role, text),
  public.list_pending_affiliations(integer, timestamptz, uuid),
  public.list_users(integer, uuid, public.app_role, boolean)
  from public, anon, authenticated;
grant execute on function public.update_profile(uuid, integer, uuid, text),
  public.request_affiliation(uuid, integer, uuid, uuid),
  public.verify_college_affiliation(uuid, integer, uuid, uuid, text, text),
  public.update_user_role(uuid, integer, uuid, public.app_role, text),
  public.list_pending_affiliations(integer, timestamptz, uuid),
  public.list_users(integer, uuid, public.app_role, boolean) to authenticated;

create function private.bootstrap_first_admin(p_id uuid, p_operator_ref text)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(981162, 1);
  if p_operator_ref is null or char_length(pg_catalog.btrim(p_operator_ref)) not between 1 and 200 then
    raise exception 'Supply an operator ticket reference';
  end if;
  if exists (select 1 from public.profiles where role = 'administrator') then
    raise exception 'An administrator already exists';
  end if;
  if not exists (select 1 from auth.users where id = p_id and email_confirmed_at is not null) then
    raise exception 'A confirmed Auth account is required';
  end if;
  update public.profiles set role = 'administrator', version = version + 1,
    updated_at = statement_timestamp() where id = p_id;
  if not found then raise exception 'Profile not found'; end if;
  insert into public.admin_audit_log(action, entity_type, entity_id, changes)
    values ('bootstrap_first_admin', 'profile', p_id,
      jsonb_build_object('operator_ref', pg_catalog.btrim(p_operator_ref)));
  return p_id;
end;
$$;
revoke all on function private.bootstrap_first_admin(uuid, text) from public, anon, authenticated;

commit;
