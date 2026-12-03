begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(78);

-- Every new row and role assignment in this file is rolled back.
insert into auth.users(id,email,email_confirmed_at) values
  (md5('phase31-admin')::uuid,'phase31-pgtap-admin@example.test',now()),
  (md5('phase31-student')::uuid,'phase31-pgtap-student@example.test',now());
update public.profiles set role = 'administrator' where id = md5('phase31-admin')::uuid;

insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,
  min_score,max_score,allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('phase31-profile-' || f.key)::uuid,s.id,f.division,f.version,'integer_pair','Simulated counters',
  0,f.maximum,f.ties,f.provisional,f.final,f.approval,f.active
from public.sports s cross join (values
  ('v1','phase31-open',1,10,false,true,true,'Synthetic test fixture v1',true),
  ('v2','phase31-open',2,3,true,true,true,'Synthetic test fixture v2',false),
  ('unapproved','phase31-open',3,10,true,false,false,null,false),
  ('no-final','phase31-review',1,10,true,false,false,'Synthetic test draft only',true)
) as f(key,division,version,maximum,ties,provisional,final,approval,active)
where s.slug = 'demo-basketball' and s.is_demo;

insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('phase31-edition-' || f.key)::uuid,season.id,series.id,'phase31-' || f.key,
  'Synthetic score fixture','模拟比分测试','published',now(),true
from public.seasons season cross join public.competition_series series
cross join (values ('first'), ('next')) f(key)
where season.is_active and season.is_demo and series.slug = 'demo-sports-festival';

insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('phase31-slot-' || f.key)::uuid,md5('phase31-edition-' || f.edition)::uuid,s.id,f.division
from public.sports s cross join (values
  ('first','first','phase31-open'), ('review','first','phase31-review'),
  ('missing','first','phase31-missing'), ('next','next','phase31-open')
) f(key,edition,division)
where s.slug = 'demo-basketball' and s.is_demo;

insert into public.matches(id,competition_id,competition_sport_id,fixture_key,
  home_college_id,away_college_id,scheduled_at,status,visibility,published_at,is_demo)
select md5('phase31-match-' || f.key)::uuid,c.id,s.id,'phase31-' || f.key,
  home.id,away.id,season.starts_at,'scheduled',f.visibility,
  case when f.visibility = 'published' then now() end,true
from (values
  ('main','first','published'::publication_status), ('private','first','draft'),
  ('review','review','published'), ('missing','missing','published'), ('next','next','published')
) f(key,slot,visibility)
join public.competition_sports s on s.id = md5('phase31-slot-' || f.slot)::uuid
join public.competitions c on c.id = s.competition_id join public.seasons season on season.id = c.season_id
join public.colleges home on home.slug = 'shaw' join public.colleges away on away.slug = 'muse';

create temporary table result_test(label text primary key, data jsonb);
grant select, insert on result_test to anon, authenticated;
insert into result_test
select f.key,jsonb_build_object('matchId',md5('phase31-match-' || f.key)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',0,'kind','draft','homeScore',6,'awayScore',2)
from (values ('main'), ('private'), ('review'), ('missing'), ('next')) f(key);
insert into result_test values ('activate',jsonb_build_object(
  'profileId',md5('phase31-profile-v2')::uuid,'expectedActivationStateVersion',0,'isActive',true));

select has_table('public','match_score_profiles','profile catalog exists');
select has_table('public','competition_score_profile_pins','slot pins exist');
select has_table('public','match_results','result heads exist');
select has_table('public','match_result_revisions','result revisions exist');
select is((select count(*) from pg_catalog.pg_class where relnamespace = 'public'::regnamespace and relrowsecurity
  and relname in ('match_score_profiles','competition_score_profile_pins','match_results','match_result_revisions')),
  4::bigint,'every score table has RLS');
select throws_ok($$insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,is_active) select sport_id,'phase31-open',20,'integer_pair','Synthetic',0,10,true,true
  from public.match_score_profiles where id = md5('phase31-profile-v1')::uuid$$,'23514',null,'unapproved profile cannot be active');

set local role anon;
select is(public.read_match_result(md5('phase31-match-main')::uuid),null::jsonb,'no score is public before entry');
select throws_ok($$select public.read_match_result(md5('phase31-match-main')::uuid,'admin')$$,'PT401',null,'anon cannot request private scope');
select throws_ok($$select public.save_match_score(gen_random_uuid(),'{}')$$,'42501',null,'anon has no mutation grant');
select throws_ok($$select * from public.match_result_revisions$$,'42501',null,'anon cannot query raw revisions');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase31-student')::uuid::text,true);
select throws_ok($$select public.save_match_score(gen_random_uuid(),data) from result_test where label='main'$$,
  'PT403',null,'student cannot submit');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),'{}')$$,'PT403',null,'student cannot publish');
select throws_ok($$select public.correct_match_result(gen_random_uuid(),'{}')$$,'PT403',null,'student cannot correct');
select throws_ok($$select public.set_match_score_profile_active(gen_random_uuid(),data) from result_test where label='activate'$$,
  'PT403',null,'student cannot activate profile');
select throws_ok($$select public.list_match_result_revisions(md5('phase31-match-main')::uuid)$$,
  'PT403',null,'student cannot read history');
select throws_ok($$select public.list_match_score_profiles(gen_random_uuid(),'phase31-open')$$,
  'PT403',null,'student cannot read profile catalog');
select throws_ok($$select * from public.admin_audit_log$$,'42501',null,'student cannot read receipt table');

select set_config('request.jwt.claim.sub',md5('phase31-admin')::uuid::text,true);
select throws_ok($$select public.set_match_score_profile_active(gen_random_uuid(), data ||
  jsonb_build_object('profileId',md5('phase31-profile-unapproved')::uuid))
  from result_test where label='activate'$$,'PT422',null,'administrator cannot activate unapproved rules');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data)
  from result_test where label='missing'$$,'PT422',null,'missing profile rejects score');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"homeScore":"6"}')
  from result_test where label='main'$$,'PT422',null,'score strings are malformed');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"homeScore":6.5}')
  from result_test where label='main'$$,'PT422',null,'fractional score is malformed');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"homeScore":11}')
  from result_test where label='main'$$,'PT422',null,'score above range is rejected');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"homeScore":-1}')
  from result_test where label='main'$$,'PT422',null,'score below range is rejected');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"awayScore":6}')
  from result_test where label='main'$$,'PT422',null,'disallowed tie is rejected');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"profileVersion":2}')
  from result_test where label='main'$$,'PT422',null,'client cannot choose validation profile');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"kind":"provisional"}')
  from result_test where label='main'$$,'PT409',null,'scheduled fixture cannot publish provisional score');
select is(public.read_match_result(md5('phase31-match-main')::uuid,'admin'),null::jsonb,'rejected initial writes leave no head');

insert into result_test select 'draft',public.save_match_score(md5('phase31-initial')::uuid,data)
  from result_test where label='main';
select is((select data#>>'{latest,kind}' from result_test where label='draft'),'draft','administrator can append draft');
select is((select public.save_match_score(md5('phase31-initial')::uuid,data) from result_test where label='main'),
  (select data from result_test where label='draft'),'identical request replays stored response');
select throws_ok($$select public.save_match_score(md5('phase31-initial')::uuid,data || '{"homeScore":7}')
  from result_test where label='main'$$,'PT409',null,'request ID cannot be reused with different score');
select throws_ok($$select public.update_match(gen_random_uuid(), jsonb_build_object(
    'id',id,'expectedVersion',version,'competitionSportId',competition_sport_id,
    'homeCollegeId',away_college_id,'awayCollegeId',home_college_id,'scheduledAt',scheduled_at,'venue',null))
  from public.matches where id = md5('phase31-match-main')::uuid$$,'PT409',null,'first draft freezes participants through Phase 2 RPC');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),jsonb_build_object(
  'matchId',md5('phase31-match-main')::uuid,'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1))$$,
  'PT409',null,'scheduled fixture cannot publish final');
select lives_ok($$select public.update_match_status(gen_random_uuid(),jsonb_build_object(
  'id',md5('phase31-match-main')::uuid,'expectedVersion',1,'status','live'))$$,'Phase 2 can mark scored fixture live');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"expectedResultVersion":1}')
  from result_test where label='main'$$,'PT409',null,'stale fixture version is rejected');

insert into result_test select 'provisional',public.save_match_score(md5('phase31-live')::uuid,
  data || '{"kind":"provisional","expectedMatchVersion":2,"expectedResultVersion":1,"homeScore":7}')
  from result_test where label='main';
select is((select data#>>'{visible,kind}' from result_test where label='provisional'),'provisional','live provisional visible in admin scope');
select is(public.read_match_result(md5('phase31-match-main')::uuid),null::jsonb,'public scope hides provisional even with admin session');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data ||
  '{"kind":"provisional","expectedMatchVersion":2,"expectedResultVersion":1}')
  from result_test where label='main'$$,'PT409',null,'stale result version is rejected');
select throws_ok($$update public.match_score_profiles set allow_final=true$$,'42501',null,'administrator browser cannot directly change rules');
select throws_ok($$insert into public.match_results(match_id) values (gen_random_uuid())$$,'42501',null,'administrator browser cannot directly insert head');
select throws_ok($$insert into public.match_result_revisions(match_id) values (gen_random_uuid())$$,'42501',null,'administrator browser cannot directly insert revision');

reset role;
set local role anon;
select is(public.read_match_result(md5('phase31-match-main')::uuid),null::jsonb,'anon cannot see live provisional result');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase31-admin')::uuid::text,true);
select is((select (public.set_match_score_profile_active(gen_random_uuid(),data)->>'profileVersion')::integer
  from result_test where label='activate'),2,'administrator can activate a reviewed replacement');
select is((public.list_match_score_profiles((select id from public.sports where slug='demo-basketball'),
  'phase31-open')->0->>'is_demo')::boolean,true,'profile list marks simulated versions from sport provenance');
select is((select (public.save_match_score(gen_random_uuid(),data || '{"homeScore":3,"awayScore":3}')#>>'{latest,profileVersion}')::integer
  from result_test where label='next'),2,'new slot uses the active version and its tie rule');
select is((select (public.save_match_score(gen_random_uuid(),data)#>>'{latest,profileVersion}')::integer
  from result_test where label='private'),1,'second fixture in a pinned slot retains its original rules');
select is(public.read_match_result(md5('phase31-match-private')::uuid),null::jsonb,'draft score in an unpublished fixture stays private');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data ||
  '{"kind":"provisional","expectedResultVersion":1}') from result_test where label='private'$$,
  'PT409',null,'an unpublished fixture cannot expose a provisional score');

select lives_ok($$select public.update_match_status(gen_random_uuid(),jsonb_build_object(
  'id',md5('phase31-match-main')::uuid,'expectedVersion',2,'status','completed'))$$,'Phase 2 can complete fixture');
select is(public.read_match_result(md5('phase31-match-main')::uuid,'admin')->'visible','null'::jsonb,
  'provisional loses visible eligibility after completion');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),jsonb_build_object(
  'matchId',md5('phase31-match-main')::uuid,'expectedMatchVersion',3,'expectedResultVersion',2,'revisionNo',1))$$,
  'PT409',null,'cannot publish an older revision');
insert into result_test select 'publish',jsonb_build_object(
  'matchId',md5('phase31-match-main')::uuid,'expectedMatchVersion',3,'expectedResultVersion',2,'revisionNo',2);
insert into result_test select 'final',public.publish_match_result(md5('phase31-final')::uuid,data)
  from result_test where label='publish';
select is((select (data#>>'{visible,revisionNo}')::integer from result_test where label='final'),3,'final publication appends revision');
select is((select (data#>>'{latest,profileVersion}')::integer from result_test where label='final'),1,'final uses the original pinned profile');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),data || '{"expectedResultVersion":3,"revisionNo":3}')
  from result_test where label='publish'$$,'PT409',null,'final cannot be silently republished');

insert into result_test select 'correct',data - 'revisionNo' ||
  '{"expectedResultVersion":3,"homeScore":8,"awayScore":2,"reason":"Synthetic correction"}'
  from result_test where label='publish';
select throws_ok($$select public.correct_match_result(gen_random_uuid(),data || '{"reason":" "}')
  from result_test where label='correct'$$,'PT422',null,'correction reason is required');
select throws_ok($$select public.correct_match_result(md5('phase31-rollback')::uuid,data || '{"homeScore":20}')
  from result_test where label='correct'$$,'PT422',null,'out-of-range correction is rolled back');
select is(public.read_match_result(md5('phase31-match-main')::uuid,'admin')->>'version','3','failed correction preserves prior head');
select is((select (public.correct_match_result(md5('phase31-corrected')::uuid,data)#>>'{visible,revisionNo}')::integer
  from result_test where label='correct'),4,'valid correction appends a final revision');
select is(public.list_match_result_revisions(md5('phase31-match-main')::uuid,4,1)->0->>'homeScore','7',
  'revision cursor can retrieve preserved original final score');
select is(public.list_match_result_revisions(md5('phase31-match-main')::uuid)->0->>'previousRevisionNo','3',
  'correction points to prior published revision');

select lives_ok($$select public.save_match_score(gen_random_uuid(),data) from result_test where label='review'$$,
  'approved draft-only profile can accept a draft');
select lives_ok($$select public.update_match_status(gen_random_uuid(),jsonb_build_object(
  'id',md5('phase31-match-review')::uuid,'expectedVersion',1,'status','completed','reason','Synthetic fixture'))$$,
  'retrospective completion is allowed with a reason');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),jsonb_build_object(
  'matchId',md5('phase31-match-review')::uuid,'expectedMatchVersion',2,'expectedResultVersion',1,'revisionNo',1))$$,
  'PT422',null,'profile without final approval cannot publish');

reset role;
set local role anon;
select ok((select score @> '{"homeScore":8,"awayScore":2,"kind":"published","revisionNo":4,"isDemo":true}'
  and not (score ?| array['recordedBy','reason','profileId','profileVersion','publishedAt'])
  from (select public.read_match_result(md5('phase31-match-main')::uuid) score) d),
  'anon sees corrected final with safe projection only');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase31-student')::uuid::text,true);
select is(public.read_match_result(md5('phase31-match-main')::uuid)->>'homeScore','8','student sees final public projection');
select set_config('request.jwt.claim.sub',md5('phase31-admin')::uuid::text,true);
select lives_ok($$select public.archive_competition(gen_random_uuid(),jsonb_build_object(
  'id',md5('phase31-edition-first')::uuid,'expectedVersion',1,'reason','Synthetic fixture'))$$,
  'Phase 2 can archive a scored edition');
select is(public.read_match_result(md5('phase31-match-main')::uuid),null::jsonb,'archiving edition hides public result');
reset role;

-- Assert constraints in immediate mode so a broken pointer cannot be hidden by the test rollback.
set constraints all immediate;
select is((select count(*) from public.match_results where match_id = md5('phase31-match-main')::uuid),
  1::bigint,'a fixture has exactly one current head');
select throws_ok($$insert into public.match_results select * from public.match_results
  where match_id = md5('phase31-match-main')::uuid$$,'23505',null,'duplicate result head is impossible');
select throws_ok($$update public.match_results set match_id = gen_random_uuid()
  where match_id = md5('phase31-match-main')::uuid$$,'23503',null,'head requires a real match');
select throws_ok($$update public.match_results set visible_kind='provisional'
  where match_id = md5('phase31-match-main')::uuid$$,'23503',null,'visible pointer requires the recorded kind');
select throws_ok($$insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,
  profile_id,profile_version,recorded_by) select match_id,revision_no,'draft',0,1,profile_id,profile_version,recorded_by
  from public.match_result_revisions where match_id = md5('phase31-match-main')::uuid and revision_no=4$$,
  '23505',null,'duplicate revision number is impossible');
select throws_ok($$insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,
  profile_id,profile_version,recorded_by) select match_id,6,'draft',0,1,profile_id,profile_version,recorded_by
  from public.match_result_revisions where match_id = md5('phase31-match-main')::uuid and revision_no=4$$,
  '23503',null,'revision numbering cannot skip a predecessor');
select throws_ok($$insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,
  profile_id,profile_version,recorded_by) select match_id,5,'draft',0,1,md5('phase31-profile-v2')::uuid,2,recorded_by
  from public.match_result_revisions where match_id = md5('phase31-match-main')::uuid and revision_no=4$$,
  '23503',null,'revision cannot switch the pinned profile');
select throws_ok($$update public.match_result_revisions set home_score=9
  where match_id=md5('phase31-match-main')::uuid and revision_no=3$$,'PT409',null,'published revision is immutable');
select throws_ok($$update public.match_score_profiles set max_score=20 where id=md5('phase31-profile-v1')::uuid$$,
  'PT409',null,'operator must create new version to change validation rules');
select throws_ok($$insert into public.competition_score_profile_pins(competition_sport_id,sport_id,division_key,profile_id,profile_version)
  select id,sport_id,division_key,md5('phase31-profile-v1')::uuid,1
  from public.competition_sports where id=md5('phase31-slot-missing')::uuid$$,
  '23503',null,'pin cannot mix slot division and validation profile');
select is((select count(*) from public.admin_audit_log where request_id=md5('phase31-rollback')::uuid),
  0::bigint,'rejected correction creates no audit receipt');
update public.profiles set role = 'student' where id = md5('phase31-admin')::uuid;
set local role authenticated;
select throws_ok($$select public.correct_match_result(md5('phase31-corrected')::uuid,data)
  from result_test where label='correct'$$,'PT403',null,'demotion revokes replay access for the same identity');
reset role;

select * from finish();
rollback;
