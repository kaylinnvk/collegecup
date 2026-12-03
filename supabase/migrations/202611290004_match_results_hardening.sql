begin;

revoke all on public.match_score_profiles, public.competition_score_profile_pins,
  public.match_results, public.match_result_revisions from public, anon, authenticated, service_role;

-- Fail closed if the grants have been inherited from another database role.
do $$
declare
  browser_role text;
  relation regclass;
begin
  foreach browser_role in array array['anon','authenticated','service_role'] loop
    foreach relation in array array['public.match_score_profiles'::regclass,
      'public.competition_score_profile_pins'::regclass,'public.match_results'::regclass,
      'public.match_result_revisions'::regclass] loop
      if has_table_privilege(browser_role,relation,'select,insert,update,delete,truncate,references,trigger')
        or has_any_column_privilege(browser_role,relation,'select,insert,update,references') then
        raise exception 'Unexpected effective privilege for % on %',browser_role,relation;
      end if;
    end loop;
  end loop;
end $$;

alter table public.match_score_profiles add constraint match_score_profiles_approval_nonblank
  check (approval_ref is null or approval_ref ~ '[^[:space:]]');
alter table public.match_result_revisions add constraint match_result_revisions_reason_nonblank
  check (reason is null or reason ~ '[^[:space:]]');

-- A first revision can be inserted before its head. Both references are checked at commit.
alter table public.match_result_revisions
  alter constraint match_result_revisions_match_id_profile_id_profile_version_fkey deferrable initially deferred;

do $$
begin
  if exists (select 1 from public.match_results h where h.latest_revision_no is distinct from
    (select max(r.revision_no) from public.match_result_revisions r where r.match_id=h.match_id)) then
    raise exception 'Existing match result head does not point to its newest revision'
      using errcode = '23514';
  end if;
end $$;

create function private.enforce_latest_match_result_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.match_results h where h.match_id = new.match_id
    and h.latest_revision_no is distinct from
      (select max(r.revision_no) from public.match_result_revisions r where r.match_id = new.match_id)) then
    raise sqlstate '23514' using constraint = 'match_result_head_is_latest';
  end if;
  return null;
end $$;

create constraint trigger match_result_head_is_latest
  after insert or update on public.match_results deferrable initially deferred
  for each row execute function private.enforce_latest_match_result_revision();
create constraint trigger match_result_revision_has_current_head
  after insert on public.match_result_revisions deferrable initially deferred
  for each row execute function private.enforce_latest_match_result_revision();

create table private.match_score_activation_states (
  sport_id uuid not null references public.sports on delete restrict,
  division_key private.catalog_key not null,
  version integer not null check (version > 0),
  primary key (sport_id, division_key)
);

create table private.match_score_profile_suspensions (
  profile_id uuid primary key references public.match_score_profiles on delete restrict,
  suspended_at timestamptz not null,
  suspended_by uuid not null references public.profiles on delete restrict,
  reason text not null check (char_length(reason) <= 300 and reason ~ '[^[:space:]]')
);
alter table private.match_score_activation_states enable row level security;
alter table private.match_score_profile_suspensions enable row level security;
revoke all on private.match_score_activation_states, private.match_score_profile_suspensions
  from public, anon, authenticated, service_role;

create or replace function public.list_match_score_profiles(p_sport_id uuid, p_division_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_match_result_admin();
  if p_sport_id is null or p_division_key is null then raise sqlstate 'PT422'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object(
    'is_demo',s.is_demo,'activation_state_version',coalesce(state.version,0),'suspended_at',suspension.suspended_at)
    order by p.version desc), '[]')
    from public.match_score_profiles p join public.sports s on s.id = p.sport_id
    left join private.match_score_activation_states state
      on state.sport_id = p.sport_id and state.division_key = p.division_key
    left join private.match_score_profile_suspensions suspension on suspension.profile_id = p.id
    where p.sport_id = p_sport_id and p.division_key = p_division_key);
end $$;

create function private.change_match_score_profile(action text, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  target public.match_score_profiles;
  previous_active integer;
  state_version integer;
  active boolean;
  reason text;
  suspended_at timestamptz;
  fields text[] := array['profileId','expectedActivationStateVersion'];
begin
  if action = 'suspend_match_score_profile' then
    fields := fields || array['reason'];
    reason := btrim(input->>'reason');
    if jsonb_typeof(input->'reason') is distinct from 'string'
      or reason !~ '[^[:space:]]' or char_length(reason) > 300 then raise sqlstate 'PT422'; end if;
    active := false;
  else
    fields := fields || array['isActive'];
    if jsonb_typeof(input->'isActive') is distinct from 'boolean' then raise sqlstate 'PT422'; end if;
    active := (input->>'isActive')::boolean;
  end if;
  if input - fields <> '{}' or jsonb_typeof(input->'profileId') is distinct from 'string' then
    raise sqlstate 'PT422';
  end if;

  select * into target from public.match_score_profiles where id = (input->>'profileId')::uuid;
  if not found then raise sqlstate 'PT404'; end if;
  -- The same lock is held in share mode by every result writer using this sport.
  perform 1 from public.sports where id = target.sport_id for update;
  select version into state_version from private.match_score_activation_states
    where sport_id = target.sport_id and division_key = target.division_key;
  state_version := coalesce(state_version,0);
  if state_version <> private.match_result_integer(input->'expectedActivationStateVersion') then
    raise sqlstate 'PT409';
  end if;
  select version into previous_active from public.match_score_profiles
    where sport_id = target.sport_id and division_key = target.division_key and is_active;
  if exists (select 1 from private.match_score_profile_suspensions where profile_id = target.id) then
    raise sqlstate 'PT409';
  end if;

  if action = 'suspend_match_score_profile' then
    suspended_at := statement_timestamp();
    insert into private.match_score_profile_suspensions(profile_id,suspended_at,suspended_by,reason)
      values(target.id,suspended_at,auth.uid(),reason);
    update public.match_score_profiles set is_active = false where id = target.id and is_active;
  else
    if active and target.approval_ref is null then raise sqlstate 'PT422'; end if;
    if (previous_active is not distinct from target.version) = active then raise sqlstate 'PT409'; end if;
    update public.match_score_profiles set is_active = false
      where sport_id = target.sport_id and division_key = target.division_key and is_active;
    if active then
      update public.match_score_profiles set is_active = true where id = target.id;
    end if;
  end if;

  state_version := state_version + 1;
  insert into private.match_score_activation_states(sport_id,division_key,version)
    values(target.sport_id,target.division_key,state_version)
    on conflict (sport_id,division_key) do update set version = excluded.version;
  return jsonb_build_object('profileId',target.id,'profileVersion',target.version,
    'previousActiveVersion',previous_active,'isActive',active,'activationStateVersion',state_version)
    || case when suspended_at is not null then jsonb_build_object('suspendedAt',suspended_at,'reason',reason)
      else '{}'::jsonb end;
end $$;

create or replace function private.append_match_result(action text, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  fixture_id uuid;
  edition_id uuid;
  edition_status public.publication_status;
  fixture public.matches;
  slot public.competition_sports;
  pin public.competition_score_profile_pins;
  profile public.match_score_profiles;
  head public.match_results;
  pending public.match_result_revisions;
  next_revision integer;
  next_kind public.result_revision_kind;
  next_visible_no integer;
  next_visible_kind public.result_revision_kind;
  home integer;
  away integer;
  reason text;
  recorded_at timestamptz := statement_timestamp();
  fields text[];
begin
  fields := array['matchId','expectedMatchVersion','expectedResultVersion'];
  case action
    when 'save_match_score' then fields := fields || array['kind','homeScore','awayScore'];
    when 'publish_match_result' then fields := fields || array['revisionNo'];
    when 'correct_match_result' then fields := fields || array['homeScore','awayScore','reason'];
    else raise sqlstate 'PT422';
  end case;
  if input - fields <> '{}' or jsonb_typeof(input->'matchId') is distinct from 'string' then raise sqlstate 'PT422'; end if;
  fixture_id := (input->>'matchId')::uuid;
  -- Match the Phase 2 edition-then-fixture lock order.
  select competition_id into edition_id from public.matches where id = fixture_id;
  if not found then raise sqlstate 'PT404'; end if;
  select status into edition_status from public.competitions where id = edition_id for update;
  select * into fixture from public.matches where id = fixture_id for update;
  if not found or fixture.competition_id <> edition_id then raise sqlstate 'PT409'; end if;
  select * into head from public.match_results where match_id = fixture_id for update;
  if fixture.version <> private.match_result_integer(input->'expectedMatchVersion')
    or coalesce(head.latest_revision_no,0) <> private.match_result_integer(input->'expectedResultVersion')
    or edition_status = 'archived' or fixture.visibility = 'archived' then raise sqlstate 'PT409'; end if;
  next_revision := coalesce(head.latest_revision_no,0) + 1;
  next_visible_no := head.visible_revision_no;
  next_visible_kind := head.visible_kind;

  if action = 'save_match_score' then
    if input->>'kind' is null or input->>'kind' not in ('draft','provisional') then raise sqlstate 'PT422'; end if;
    next_kind := (input->>'kind')::public.result_revision_kind;
    if head.visible_kind = 'published' or fixture.status not in ('scheduled','live','completed')
      or (next_kind = 'provisional' and (fixture.status <> 'live' or fixture.visibility <> 'published' or edition_status <> 'published'))
      then raise sqlstate 'PT409'; end if;
  else
    if head.match_id is null or fixture.status <> 'completed' or fixture.visibility <> 'published'
      or edition_status <> 'published' then raise sqlstate 'PT409'; end if;
    next_kind := 'published';
    if action = 'publish_match_result' then
      if head.visible_kind = 'published'
        or head.latest_revision_no <> private.match_result_integer(input->'revisionNo') then raise sqlstate 'PT409'; end if;
      select * into pending from public.match_result_revisions
        where match_id = fixture_id and revision_no = head.latest_revision_no;
      home := pending.home_score;
      away := pending.away_score;
    else
      if head.visible_kind is distinct from 'published' then raise sqlstate 'PT409'; end if;
      reason := btrim(input->>'reason');
      if jsonb_typeof(input->'reason') is distinct from 'string'
        or reason !~ '[^[:space:]]' or char_length(reason) > 300 then raise sqlstate 'PT422'; end if;
    end if;
  end if;
  if action <> 'publish_match_result' then
    home := private.match_result_integer(input->'homeScore');
    away := private.match_result_integer(input->'awayScore');
  end if;

  select * into slot from public.competition_sports where id = fixture.competition_sport_id for update;
  select * into pin from public.competition_score_profile_pins where competition_sport_id = slot.id;
  -- Block activation or suspension until this result transaction finishes.
  perform 1 from public.sports where id = slot.sport_id for share;
  if pin.competition_sport_id is null then
    select * into profile from public.match_score_profiles
      where sport_id = slot.sport_id and division_key = slot.division_key and is_active;
  else
    select * into profile from public.match_score_profiles where id = pin.profile_id;
  end if;
  if exists (select 1 from private.match_score_profile_suspensions where profile_id = profile.id) then
    raise sqlstate 'PT409';
  end if;
  if profile.approval_ref is null or profile.score_format <> 'integer_pair'
    or home not between profile.min_score and profile.max_score
    or away not between profile.min_score and profile.max_score or (not profile.allow_ties and home = away)
    or (next_kind = 'provisional' and not profile.allow_provisional)
    or (next_kind = 'published' and not profile.allow_final) then raise sqlstate 'PT422'; end if;

  if pin.competition_sport_id is null then
    insert into public.competition_score_profile_pins(competition_sport_id,sport_id,division_key,profile_id,profile_version)
      values(slot.id,slot.sport_id,slot.division_key,profile.id,profile.version);
  end if;
  if next_kind <> 'draft' then
    next_visible_no := next_revision;
    next_visible_kind := next_kind;
  end if;
  insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,profile_id,
      profile_version,reason,recorded_by,created_at,published_at)
    values(fixture_id,next_revision,next_kind,home,away,profile.id,profile.version,reason,auth.uid(),recorded_at,
      case when next_kind = 'published' then recorded_at end);
  insert into public.match_results(match_id,competition_sport_id,profile_id,profile_version,
      latest_revision_no,visible_revision_no,visible_kind,created_at,updated_at)
    values(fixture_id,slot.id,profile.id,profile.version,next_revision,next_visible_no,next_visible_kind,recorded_at,recorded_at)
    on conflict (match_id) do update set latest_revision_no = excluded.latest_revision_no,
      visible_revision_no = excluded.visible_revision_no, visible_kind = excluded.visible_kind, updated_at = excluded.updated_at;
  return public.read_match_result(fixture_id,'admin');
end $$;

create or replace function private.write_match_result(action text, request uuid, input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  fingerprint text;
  receipt public.admin_audit_log;
  reply jsonb;
  entity text;
  target uuid;
  audit_changes jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock_shared(981162,1);
  perform private.require_match_result_admin();
  if request is null or jsonb_typeof(input) is distinct from 'object' then raise sqlstate 'PT422'; end if;
  fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(input::text,'UTF8')),'hex');
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || action || ':' || request::text,0));
  select * into receipt from public.admin_audit_log
    where actor_id = actor and request_id = request and admin_audit_log.action = write_match_result.action;
  if found then
    if receipt.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return receipt.response_snapshot;
  end if;
  if action in ('set_match_score_profile_active','suspend_match_score_profile') then
    reply := private.change_match_score_profile(action,input);
    entity := 'match_score_profile';
    target := (reply->>'profileId')::uuid;
    audit_changes := reply;
  else
    reply := private.append_match_result(action,input);
    entity := 'match_result';
    target := (reply->>'matchId')::uuid;
    audit_changes := jsonb_build_object('revisionNo', reply->'version', 'kind', reply#>'{latest,kind}',
      'profileId', reply#>'{latest,profileId}', 'profileVersion', reply#>'{latest,profileVersion}',
      'reason', reply#>'{latest,reason}');
  end if;
  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,
    request_fingerprint,changes,response_snapshot)
    values(actor,action,entity,target,request,fingerprint,audit_changes,reply);
  return reply;
exception
  when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
end $$;

drop function private.set_match_score_profile_active(jsonb);

create function public.suspend_match_score_profile(p_request_id uuid,p_input jsonb) returns jsonb
language sql set search_path = '' security definer as $$
  select private.write_match_result('suspend_match_score_profile',p_request_id,p_input);
$$;

revoke all on function private.enforce_latest_match_result_revision(), private.change_match_score_profile(text,jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.suspend_match_score_profile(uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.suspend_match_score_profile(uuid,jsonb) to authenticated;

commit;
