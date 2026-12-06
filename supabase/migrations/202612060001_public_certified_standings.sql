-- The function returns only the already-public certification projection. It does not expose
-- private award, evidence, roster, or audit records, and leaves table RLS unchanged.
create or replace function public.read_championship_standings(p_filters jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare selector jsonb;
begin
  selector := championship_private.certification_selector(p_filters);
  return championship_private.certification_state(selector)->'public';
end $$;

revoke all on function public.read_championship_standings(jsonb) from public;
grant execute on function public.read_championship_standings(jsonb) to anon, authenticated;
