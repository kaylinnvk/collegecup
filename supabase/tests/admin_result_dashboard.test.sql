begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into auth.users(id,email,email_confirmed_at)
values (md5('phase33-admin')::uuid,'phase33-admin@example.test',now()),
  (md5('phase33-student')::uuid,'phase33-student@example.test',now());
update public.profiles set role='administrator' where id=md5('phase33-admin')::uuid;
insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('phase33-profile')::uuid,id,'phase33-sql',1,'integer_pair','Simulated counters',0,9,
  false,true,true,'Synthetic dashboard fixture',true from public.sports where slug='demo-basketball';
insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('phase33-edition')::uuid,s.id,c.id,'phase33-sql','Result dashboard test','赛果列表测试','published',now(),true
from public.seasons s cross join public.competition_series c where s.is_active and s.is_demo and c.slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('phase33-slot')::uuid,md5('phase33-edition')::uuid,id,'phase33-sql' from public.sports where slug='demo-basketball';
insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('phase33-match-' || n)::uuid,c.id,md5('phase33-slot')::uuid,'phase33-score-' || n,
  h.id,a.id,s.starts_at + (n || ' hour')::interval,'completed','published',now(),true
from public.competitions c join public.seasons s on s.id=c.season_id
cross join public.colleges h cross join public.colleges a cross join (values(1),(2)) v(n)
where c.id=md5('phase33-edition')::uuid and h.slug='shaw' and a.slug='muse';

set local role anon;
select throws_ok($$select public.read_admin_match_result_dashboard('{}')$$,'42501',null,'anonymous user has no dashboard access');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase33-student')::uuid::text,true);
select throws_ok($$select public.read_admin_match_result_dashboard('{}')$$,'PT403',null,'student cannot read dashboard');
select set_config('request.jwt.claim.sub',md5('phase33-admin')::uuid::text,true);
select throws_ok($$select public.read_admin_match_result_dashboard('{"limit":0}')$$,'PT422',null,'page size is validated');
select throws_ok($$select public.read_admin_match_result_dashboard('{"scope":"public"}')$$,'PT422',null,'scope is administrator-only');
select is(public.read_admin_match_result_dashboard(
  jsonb_build_object('competitionId',md5('phase33-edition')::uuid,'search','sHaW','limit',1))->'counts',
  '{"eligible":2,"awaiting":2,"provisional":0,"published":0,"review":0}'::jsonb,'counts match both rows despite pagination');
select is(public.read_admin_match_result_dashboard(jsonb_build_object('competitionId',md5('phase33-edition')::uuid,
  'limit',1))->>'nextCursor','1','first page returns integer cursor');
select is(public.read_admin_match_result_dashboard(jsonb_build_object('competitionId',md5('phase33-edition')::uuid,
  'cursor',1,'limit',1))->'items'->0->'fixture'->>'fixtureKey','phase33-score-2','second page is correctly ordered');
select lives_ok($$select public.save_match_score(gen_random_uuid(),jsonb_build_object(
  'matchId',md5('phase33-match-1')::uuid,'expectedMatchVersion',1,'expectedResultVersion',0,'kind','draft',
  'homeScore',3,'awayScore',1))$$,'a result creates the slot pin');
select is(public.read_admin_match_result_dashboard(jsonb_build_object('matchId',md5('phase33-match-2')::uuid))
  ->'items'->0->>'profilePinned','true','a match with zero results still uses the slot pin');
select lives_ok($$select public.publish_match_result(gen_random_uuid(),jsonb_build_object(
  'matchId',md5('phase33-match-1')::uuid,'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1))$$,'final publishes');
select is(public.read_admin_match_result_dashboard(jsonb_build_object('competitionId',md5('phase33-edition')::uuid,
  'status','published'))->'items'->0->'publishedScore','{"homeScore":3,"awayScore":1}'::jsonb,'status-filtered summary shows published score');
reset role;
set constraints all immediate;
select * from finish();
rollback;
