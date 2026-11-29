begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(26);

insert into auth.users(id,email,email_confirmed_at) values
  ('213025c7-47dc-4001-9000-000000000001','phase2-pgtap-admin@example.test',now()),
  ('213025c7-47dc-4001-9000-000000000002','phase2-pgtap-student@example.test',now());
update public.profiles set role = 'administrator' where id = '213025c7-47dc-4001-9000-000000000001';

create temporary table sports_test(label text primary key, data jsonb);
grant select, insert on sports_test to authenticated, anon;
insert into sports_test values ('edition', jsonb_build_object(
  'seasonId',(select id from public.seasons where is_active),
  'seriesId',(select id from public.competition_series where slug='demo-sports-festival'),
  'editionKey','pgtap-edition','title',jsonb_build_object('en','Draft test','zh','测试'),
  'description',jsonb_build_object('en','','zh',''),
  'sportSlots',(select jsonb_agg(jsonb_build_object('sportId',id,'divisionKey','open','divisionName',null) order by slug)
    from public.sports where slug in ('demo-basketball','demo-badminton'))
));

select has_table('public','sports','sports catalog exists');
select has_table('public','competition_series','competition series exists');
select has_table('public','competitions','editions exist');
select has_table('public','competition_sports','sport/division slots exist');
select has_table('public','matches','fixtures exist');
select ok((select count(*) >= 3 from public.sports where is_demo),'seed sports loaded');
select ok(not has_table_privilege('authenticated','public.matches','insert'),'no direct client fixture writes');

set local role anon;
select throws_ok($$select public.create_competition(gen_random_uuid(),'{}')$$,'42501',null,'anon cannot create editions');
select throws_ok($$select public.read_sports_data('competitions','admin','{}')$$,'PT401',null,'anon cannot request admin reads');
reset role;
set local role authenticated;
set local "request.jwt.claim.sub" = '213025c7-47dc-4001-9000-000000000002';
select throws_ok($$select public.create_competition(gen_random_uuid(),'{}')$$,'PT403',null,'student cannot create editions');
select throws_ok($$select public.read_sports_data('competitions','admin','{}')$$,'PT403',null,'student cannot request admin reads');
set local "request.jwt.claim.sub" = '213025c7-47dc-4001-9000-000000000001';

select throws_ok($$select public.create_competition(gen_random_uuid(),
  (select data || '{"isDemo":false}' from sports_test where label='edition'))$$,'PT422',null,'client cannot supply demo provenance');
select throws_ok($$select public.create_competition(gen_random_uuid(),
  (select jsonb_set(data,'{sportSlots}',jsonb_build_array(data->'sportSlots'->0,data->'sportSlots'->0))
   from sports_test where label='edition'))$$,'PT409',null,'duplicate slots reject the whole transaction');
select is((select count(*) from public.competitions where edition_key='pgtap-edition'),0::bigint,'failed draft insertion rolled back');

insert into sports_test
  select 'draft',public.create_competition('213025c7-47dc-4001-9000-000000000003',data) from sports_test where label='edition';
select is((select jsonb_array_length(data->'sportSlots') from sports_test where label='draft'),2,'edition has two slots');
select is((select (data->>'isDemo')::boolean from sports_test where label='draft'),true,'edition provenance is inherited');
select is((select public.create_competition('213025c7-47dc-4001-9000-000000000003',data) from sports_test where label='edition'),
  (select data from sports_test where label='draft'),'same request returns receipt');
select is((select jsonb_array_length(public.read_sports_data('competitions','public',
  jsonb_build_object('id',data->'id'))->'items') from sports_test where label='draft'),0,'public scope hides draft even for admin');

insert into sports_test select 'fixture-input',jsonb_build_object('competitionId',data->'id',
  'competitionSportId',data->'sportSlots'->0->'id','fixtureKey','pgtap-fixture',
  'homeCollegeId',(select id from public.colleges where slug='shaw'),'awayCollegeId',(select id from public.colleges where slug='muse'),
  'scheduledAt','2026-12-02T14:00:00+08:00','venue',null) from sports_test where label='draft';
select throws_ok($$select public.create_match(gen_random_uuid(),data || jsonb_build_object('awayCollegeId',data->'homeCollegeId'))
  from sports_test where label='fixture-input'$$,'PT422',null,'same-college fixture denied');
select throws_ok($$select public.create_match(gen_random_uuid(),data || jsonb_build_object('competitionSportId',gen_random_uuid()))
  from sports_test where label='fixture-input'$$,'PT422',null,'invalid slot denied');
insert into sports_test select 'match',public.create_match(gen_random_uuid(),data) from sports_test where label='fixture-input';
select throws_ok($$select public.update_match(gen_random_uuid(), f.data - array['competitionId','fixtureKey']
  || jsonb_build_object('id',m.data->'id','expectedVersion',m.data->'version','visibility','published'))
  from sports_test f cross join sports_test m where f.label='fixture-input' and m.label='match'$$,'PT409',null,'draft parent blocks publication');
insert into sports_test select 'edition-published',public.publish_competition(gen_random_uuid(),
  jsonb_build_object('id',data->'id','expectedVersion',data->'version')) from sports_test where label='draft';
select is((select jsonb_array_length(public.read_sports_data('matches','public',jsonb_build_object('id',data->'id'))->'items')
  from sports_test where label='match'),0,'publishing edition leaves draft fixture private');
insert into sports_test select 'match-published',public.update_match(gen_random_uuid(), f.data - array['competitionId','fixtureKey']
  || jsonb_build_object('id',m.data->'id','expectedVersion',m.data->'version','visibility','published'))
  from sports_test f cross join sports_test m where f.label='fixture-input' and m.label='match';
select throws_ok($$select public.update_match_status(gen_random_uuid(),
  jsonb_build_object('id',data->'id','expectedVersion',data->'version','status','cancelled'))
  from sports_test where label='match-published'$$,'PT422',null,'cancellation requires a reason');
insert into sports_test select 'cancelled',public.update_match_status(gen_random_uuid(),
  jsonb_build_object('id',data->'id','expectedVersion',data->'version','status','cancelled','reason','Weather'))
  from sports_test where label='match-published';
select throws_ok($$select public.update_match_status(gen_random_uuid(),
  jsonb_build_object('id',data->'id','expectedVersion',data->'version','status','scheduled'))
  from sports_test where label='cancelled'$$,'PT409',null,'cancelled fixture is terminal');
reset role;
set local role anon;
select is((select jsonb_array_length(public.read_sports_data('competitions','public',jsonb_build_object('id',data->'id'))->'items')
  from sports_test where label='edition-published'),1,'anon reads published edition');
select is((select public.read_sports_data('matches','public',jsonb_build_object('id',data->'id'))->'items'->0->>'status'
  from sports_test where label='cancelled'),'cancelled','anon can see published cancellation');
select * from finish();
rollback;
