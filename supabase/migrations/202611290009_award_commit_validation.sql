begin;

-- Deferred triggers fire after the award RPC's definer context has ended.
-- Keep private grants closed and let only the trigger validate at commit as its owner.
alter function championship_private.validate_outcome() security definer;
alter function championship_private.validate_outcome() set search_path = '';
revoke all on function championship_private.validate_outcome() from public, anon, authenticated, service_role;

do $$
declare api_role text;
begin
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if has_function_privilege(api_role,'championship_private.validate_outcome()','execute') then
      raise exception 'Unexpected effective award commit-validator privilege for %',api_role;
    end if;
  end loop;
end $$;

commit;
