begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

select is(
  (select count(*) from pg_catalog.pg_tables where schemaname = 'public' and tablename in
    ('colleges', 'seasons', 'college_season_populations', 'profiles', 'events', 'registrations',
     'attendance', 'results', 'point_transactions', 'badges', 'user_badges')),
  11::bigint, 'all baseline tables exist'
);
select ok(not exists (
  select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname in
    ('colleges', 'seasons', 'college_season_populations', 'profiles', 'events', 'registrations',
     'attendance', 'results', 'point_transactions', 'badges', 'user_badges', 'admin_audit_log')
    and not c.relrowsecurity
), 'RLS is enabled for baseline and audit tables');
select has_fk('public', 'profiles', 'profiles retain foreign keys');
select throws_ok($$ insert into public.profiles (id, display_name)
  values ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'Unlinked') $$, '23503', null,
  'profile cannot be created without an Auth identity');
select has_fk('public', 'results', 'legacy results retain foreign keys');
select has_function('public', 'is_admin', 'administrator predicate exists');
select has_function('public', 'award_points',
  array['uuid','uuid','uuid','uuid','integer','text','text','uuid','jsonb'], 'personal award function preserved');
select is((select count(*) from public.colleges where is_demo), 8::bigint, 'eight seeded demo colleges');
select is((select count(*) from public.seasons where is_demo and is_active), 1::bigint, 'one active demo season');
select ok(not has_table_privilege('anon', 'public.profiles', 'select'), 'no anonymous profile table read');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'role', 'update'), 'role cannot be directly edited');
select ok(not has_table_privilege('authenticated', 'public.admin_audit_log', 'select'), 'audit receipts are private');
select ok(not has_function_privilege('authenticated',
  'public.award_points(uuid,uuid,uuid,uuid,integer,text,text,uuid,jsonb)', 'execute'),
  'legacy personal point mutation is deferred');
select * from finish();
rollback;
