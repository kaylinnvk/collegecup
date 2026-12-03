begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(44);

insert into auth.users(id,email,email_confirmed_at) values
  (md5('phase311-admin')::uuid,'phase311-pgtap-admin@example.test',now()),
  (md5('phase311-student')::uuid,'phase311-pgtap-student@example.test',now());
update public.profiles set role='administrator' where id=md5('phase311-admin')::uuid;

insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('phase311-profile-' || n)::uuid,id,'phase311-sql',n,'integer_pair','Synthetic units',0,9,
  true,true,true,E'Synthetic\tapproval',n=1
from public.sports cross join (values (1),(2)) v(n) where slug='demo-basketball' and is_demo;

insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('phase311-edition')::uuid,s.id,c.id,'phase311-sql','Synthetic test','模拟测试','published',now(),true
from public.seasons s cross join public.competition_series c
where s.is_active and s.is_demo and c.slug='demo-sports-festival';

insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('phase311-slot')::uuid,md5('phase311-edition')::uuid,id,'phase311-sql'
from public.sports where slug='demo-basketball' and is_demo;

insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('phase311-match-' || n)::uuid,c.id,md5('phase311-slot')::uuid,'synthetic-' || n,
  h.id,a.id,s.starts_at,'completed','published',now(),true
from public.competitions c join public.seasons s on s.id=c.season_id
cross join public.colleges h cross join public.colleges a cross join (values(1),(2)) v(n)
where c.id=md5('phase311-edition')::uuid and h.slug='shaw' and a.slug='muse';

create temporary table hardening_test(label text primary key,data jsonb);
grant select,insert on hardening_test to authenticated;
insert into hardening_test
select 'match-' || n,jsonb_build_object('matchId',md5('phase311-match-' || n)::uuid,'expectedMatchVersion',1,
 'expectedResultVersion',0,'kind','draft','homeScore',3,'awayScore',1) from (values(1),(2)) v(n);
insert into hardening_test values
  ('publish-1','{"expectedMatchVersion":1,"expectedResultVersion":1,"revisionNo":1}'::jsonb ||
    jsonb_build_object('matchId',md5('phase311-match-1')::uuid)),
  ('publish-2','{"expectedMatchVersion":1,"expectedResultVersion":1,"revisionNo":1}'::jsonb ||
    jsonb_build_object('matchId',md5('phase311-match-2')::uuid)),
  ('correct','{"expectedMatchVersion":1,"expectedResultVersion":2,"homeScore":4,"awayScore":1}'::jsonb ||
    jsonb_build_object('matchId',md5('phase311-match-1')::uuid,'reason',E'Corrected\nscore'));

select ok(not has_table_privilege('service_role',rel,'select,insert,update,delete,truncate,references,trigger')
  and not has_any_column_privilege('service_role',rel,'select,insert,update,references'),
  'service_role has no inherited table or column access to ' || rel)
from (values ('public.match_score_profiles'),('public.competition_score_profile_pins'),
 ('public.match_results'),('public.match_result_revisions')) v(rel);
set local role service_role;
select throws_ok($$update public.match_results set latest_revision_no=1$$,'42501',null,'service_role cannot move the head');
select throws_ok($$insert into public.match_result_revisions(match_id) values(gen_random_uuid())$$,
  '42501',null,'service_role cannot append an unvalidated revision');
select throws_ok($$delete from public.competition_score_profile_pins$$,'42501',null,'service_role cannot clear a pin');
select throws_ok($$truncate public.match_result_revisions$$,'42501',null,'service_role cannot truncate revisions');
reset role;

select throws_ok(format($q$insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,
  min_score,max_score,allow_ties,approval_ref)
  select id,'phase311-blank',1,'integer_pair','Synthetic units',0,9,true,%L
  from public.sports where slug='demo-basketball'$q$,v.input),'23514',null,'reject invalid approval: ' || label)
from (values ('empty',''),('spaces','  '),('tab',E'\t'),('newline',E'\n'),('too long',repeat('a',301))) v(label,input);

set local role anon;
select throws_ok($$select public.suspend_match_score_profile(gen_random_uuid(),'{}')$$,
  '42501',null,'anonymous users have no execute grant to suspend releases');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase311-student')::uuid::text,true);
select throws_ok($$select public.suspend_match_score_profile(gen_random_uuid(),'{}')$$,
  'PT403',null,'a student cannot suspend releases');
select set_config('request.jwt.claim.sub',md5('phase311-admin')::uuid::text,true);
select lives_ok($$select public.save_match_score(gen_random_uuid(),data)
  from hardening_test where label in ('match-1','match-2')$$,'valid approved profile and scores create pinned draft revisions');
select lives_ok($$select public.publish_match_result(gen_random_uuid(),data) from hardening_test where label='publish-1'$$,
  'create the first final');
select throws_ok(format($q$select public.correct_match_result(gen_random_uuid(),data || jsonb_build_object('reason',%L))
  from hardening_test where label='correct'$q$,v.input),'PT422',null,'reject invalid correction reason: ' || label)
from (values ('empty',''),('spaces','  '),('tab',E'\t'),('newline',E'\n'),('too long',repeat('a',301))) v(label,input);
reset role;

create function pg_temp.force_receipt_failure() returns trigger language plpgsql as $$
begin
  if not exists(select 1 from public.match_results h join public.match_result_revisions r
    on (h.match_id,h.latest_revision_no)=(r.match_id,r.revision_no)
    where h.match_id=new.entity_id and r.revision_no=3 and r.kind='published') then
    raise exception 'Correction never reached intermediate writes';
  end if;
  raise sqlstate 'PT500';
end $$;
create trigger test_force_receipt_failure before insert on public.admin_audit_log
  for each row when (new.request_id=md5('phase311-error')::uuid) execute function pg_temp.force_receipt_failure();

set local role authenticated;
select throws_ok($$select public.correct_match_result(md5('phase311-error')::uuid,data)
  from hardening_test where label='correct'$$,'PT500',null,'force failure after both revision and head writes');
reset role;
select is((select latest_revision_no from public.match_results where match_id=md5('phase311-match-1')::uuid),
  2,'rollback preserves the head');
select is((select count(*) from public.match_result_revisions where match_id=md5('phase311-match-1')::uuid),
  2::bigint,'rollback removes the intermediate revision');
select is((select count(*) from public.admin_audit_log where request_id=md5('phase311-error')::uuid),
  0::bigint,'rollback leaves no audit receipt');
drop trigger test_force_receipt_failure on public.admin_audit_log;

set local role authenticated;
select is((select public.correct_match_result(md5('phase311-error')::uuid,data)->>'version'
  from hardening_test where label='correct'),'3','same request succeeds after the forced error is removed');
select is(public.list_match_result_revisions(md5('phase311-match-1')::uuid,3,1)->0->>'homeScore','3',
  'the prior published score survives correction');
reset role;

select throws_ok($q$do $$begin
  update public.match_results set latest_revision_no=2,visible_revision_no=2
    where match_id=md5('phase311-match-1')::uuid;
  set constraints all immediate;
end $$;$q$,'23514',null,'a head cannot move to an older valid final');
select throws_ok($q$do $$begin
  insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,
    profile_id,profile_version,recorded_by)
  select match_id,4,'draft',3,1,profile_id,profile_version,recorded_by
  from public.match_result_revisions where match_id=md5('phase311-match-1')::uuid and revision_no=3;
  set constraints all immediate;
end $$;$q$,'23514',null,'a newer revision cannot commit without moving its head');

set local role authenticated;
select is(public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-2')::uuid,'expectedActivationStateVersion',0,'isActive',true))
    ->>'activationStateVersion','1','activation increments state version');
select is(public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-1')::uuid,'expectedActivationStateVersion',1,'isActive',true))
    ->>'activationStateVersion','2','restoring the earlier active release also increments state version');
select throws_ok($$select public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-2')::uuid,'expectedActivationStateVersion',0,'isActive',true))$$,
  'PT409',null,'stale activation fails after v1 to v2 to v1');
select is(public.suspend_match_score_profile(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-1')::uuid,'expectedActivationStateVersion',2,'reason','Emergency review'))
    ->>'activationStateVersion','3','suspension advances scope version and disables the pinned release');
select throws_ok($$select public.save_match_score(gen_random_uuid(),data || '{"expectedResultVersion":1}')
  from hardening_test where label='match-2'$$,'PT409',null,'suspended pin blocks subsequent score saves');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),data) from hardening_test where label='publish-2'$$,
  'PT409',null,'suspended pin blocks final publication');
select throws_ok($$select public.correct_match_result(gen_random_uuid(),data || '{"expectedResultVersion":3}')
  from hardening_test where label='correct'$$,'PT409',null,'suspended pin blocks correction');
select is(jsonb_array_length(public.list_match_result_revisions(md5('phase311-match-1')::uuid)),
  3,'administrator history survives suspension');
select throws_ok($$select public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-1')::uuid,'expectedActivationStateVersion',3,'isActive',true))$$,
  'PT409',null,'a suspended release cannot be reactivated');
select is(public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-2')::uuid,'expectedActivationStateVersion',3,'isActive',true))
    ->>'activationStateVersion','4','approved replacement can be activated for future pins');
select throws_ok($$select public.publish_match_result(gen_random_uuid(),data) from hardening_test where label='publish-2'$$,
  'PT409',null,'new activation does not replace an existing suspended pin');
select is(public.set_match_score_profile_active(gen_random_uuid(),jsonb_build_object(
  'profileId',md5('phase311-profile-2')::uuid,'expectedActivationStateVersion',4,'isActive',false))
    ->>'activationStateVersion','5','deactivation increments version even when no release remains active');
select is(public.list_match_score_profiles((select id from public.sports where slug='demo-basketball'),
  'phase311-sql')->0->>'activation_state_version','5','profile list reports the current scope counter');
reset role;

set local role anon;
select is(public.read_match_result(md5('phase311-match-1')::uuid)->>'revisionNo','3',
  'suspension preserves eligible public finals');
reset role;

set constraints all immediate;
select * from finish();
rollback;
