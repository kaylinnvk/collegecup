-- Demo policy: self-selected affiliations are immediately effective. The RPC keeps ownership,
-- optimistic locking, idempotency, and audit guarantees; table RLS is unchanged.
create or replace function public.request_affiliation(
  p_id uuid, p_expected_version integer, p_request_id uuid, p_college_id uuid
) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  member public.profiles;
  receipt public.admin_audit_log;
  fingerprint text;
begin
  if actor is null then raise sqlstate 'PT401'; end if;
  perform pg_catalog.pg_advisory_xact_lock_shared(981162, 1);
  if actor is distinct from p_id then raise sqlstate 'PT403'; end if;
  if p_id is null or p_request_id is null or coalesce(p_expected_version, 0) < 1 or p_college_id is null then
    raise sqlstate 'PT422';
  end if;

  fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    jsonb_build_array(p_id, p_expected_version, p_college_id)::text, 'UTF8')), 'hex');
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || ':request_affiliation:' || p_request_id::text, 0));
  select * into receipt from public.admin_audit_log
    where actor_id = actor and action = 'request_affiliation' and request_id = p_request_id;
  if found then
    if receipt.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return pg_catalog.jsonb_populate_record(null::public.profiles, receipt.response_snapshot);
  end if;

  select * into member from public.profiles where id = p_id for update;
  if not found then raise sqlstate 'PT404'; end if;
  if member.version <> p_expected_version then raise sqlstate 'PT409'; end if;
  if (member.college_id is null) <> (member.affiliation_verified_at is null) then raise sqlstate 'PT409'; end if;
  if not exists (select 1 from public.colleges where id = p_college_id) then raise sqlstate 'PT404'; end if;
  if p_college_id = member.college_id then raise sqlstate 'PT409'; end if;

  update public.profiles
    set college_id = p_college_id,
        affiliation_verified_at = statement_timestamp(),
        requested_college_id = null,
        affiliation_requested_at = null,
        updated_at = statement_timestamp(),
        version = member.version + 1
    where id = p_id
    returning * into member;

  insert into public.admin_audit_log(
    actor_id, action, entity_type, entity_id, request_id, request_fingerprint, changes, response_snapshot
  ) values (
    actor, 'request_affiliation', 'profile', p_id, p_request_id, fingerprint,
    jsonb_build_object('college_id', p_college_id, 'affiliation_verified', true), to_jsonb(member)
  );
  return member;
end;
$$;

revoke all on function public.request_affiliation(uuid, integer, uuid, uuid) from public, anon;
grant execute on function public.request_affiliation(uuid, integer, uuid, uuid) to authenticated;
