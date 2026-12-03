begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

insert into auth.users(id,email,email_confirmed_at)
select md5('p42-'||tag)::uuid,'phase42-pgtap-'||tag||'@example.test',now()
from (values ('actor'),('reviewer'),('student')) roles(tag);
update public.profiles set role='administrator' where id in (md5('p42-actor')::uuid,md5('p42-reviewer')::uuid);
select set_config('request.jwt.claim.sub',md5('p42-actor')::uuid::text,true);

insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
select md5('p42-rule-'||d)::uuid,s.id,d,'phase42-tests',1,3,true from public.seasons s
cross join (values ('academic'),('sports')) domains(d) where s.name='Demo 2026';
insert into championship_private.placement_values
select r.id,p,points from championship_private.rule_releases r
cross join (values(1,100.000000),(2,80.000000),(3,12.000000),(4,9.000002),(5,0.000000)) v(p,points)
where r.rule_key='phase42-tests';
update championship_private.rule_releases set status='approved',approval_ref='Synthetic test rules',approved_by=auth.uid()
where rule_key='phase42-tests';
update championship_private.rule_releases set status='active' where rule_key='phase42-tests';

insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('p42-profile')::uuid,id,'p42-award',1,'integer_pair','Synthetic',0,9,true,false,true,'Synthetic tests',true
from public.sports where slug='demo-basketball';
insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('p42-edition-'||k)::uuid,y.id,s.id,'p42-'||k,'Synthetic awards','测试','published',now(),true
from public.seasons y cross join public.competition_series s cross join (values('a'),('other')) ids(k)
where y.name='Demo 2026' and s.slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('p42-slot-'||k)::uuid,md5('p42-edition-'||k)::uuid,s.id,'p42-award'
from public.sports s cross join (values('a'),('other')) ids(k) where s.slug='demo-basketball';
insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('p42-match-'||k)::uuid,e.id,sl.id,'p42-'||k,home.id,away.id,y.starts_at+interval '3 days','completed','published',now(),true
from (values('a','a'),('b','a'),('wrong','other')) ids(k,ed)
join public.competitions e on e.id=md5('p42-edition-'||ed)::uuid join public.seasons y on y.id=e.season_id
join public.competition_sports sl on sl.competition_id=e.id
join public.colleges home on home.slug='shaw' join public.colleges away on away.slug='muse';
set local role authenticated;
select public.save_match_score(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-'||k)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',0,'kind','draft','homeScore',4,'awayScore',1)) from (values('a'),('b'),('wrong')) ids(k);
select public.publish_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-'||k)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1)) from (values('a'),('b'),('wrong')) ids(k);
reset role;

insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,academic_key,academic_title,eligibility,outcome_status)
select md5('p42-comp-'||k)::uuid,s.id,d,case when d='sports' then md5('p42-edition-a')::uuid end,
  case when d='academic' then 'p42-test' end,case when d='academic' then 'Synthetic Academic Contest' end,'eligible','completed'
from public.seasons s cross join (values('academic','academic'),('sports','sports')) x(k,d) where s.name='Demo 2026';
insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
select md5('p42-scope-'||k)::uuid,c.id,c.season_id,c.domain,md5('p42-rule-'||c.domain)::uuid,
  case when c.domain='sports' then md5('p42-slot-a')::uuid end,k
from (values('academic','academic'),('independent','academic'),('sports','sports'),('cross','sports'),('decisive','sports')) s(k,d)
join championship_private.award_competitions c on c.id=md5('p42-comp-'||d)::uuid;
insert into championship_private.scope_publication_policy(scope_id,reviewer_policy,basis,required_match_ids)
select md5('p42-scope-'||k)::uuid,p,b,m from (values
  ('academic','demo_same_admin','academic','{}'::uuid[]),('independent','independent','academic','{}'::uuid[]),
  ('sports','demo_same_admin','tournament',array[md5('p42-match-a')::uuid,md5('p42-match-b')::uuid]),
  ('cross','demo_same_admin','decisive_match',array[md5('p42-match-wrong')::uuid]),
  ('decisive','demo_same_admin','decisive_match',array[md5('p42-match-a')::uuid])) cf(k,p,b,m);
insert into championship_private.award_eligibility select s.id,c.id,'eligible' from championship_private.award_scopes s
cross join public.colleges c where c.slug in ('shaw','muse','ling');
insert into championship_private.award_slots select s.id,s.rule_release_id,v.placement from championship_private.award_scopes s
join championship_private.placement_values v on v.rule_release_id=s.rule_release_id;

-- This rollback-only season verifies the official gate. Its rule stays unapproved with no values.
insert into public.seasons(id,name,starts_at,ends_at,is_active,is_demo)
values (md5('p42-unapproved-season')::uuid,'Synthetic unapproved policy boundary',now(),now()+interval '1 year',false,false);
insert into public.colleges(id,slug,name_en,name_zh,is_demo)
values (md5('p42-other-provenance')::uuid,'p42-other-provenance','Synthetic provenance boundary','测试',false);
insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
values (md5('p42-unapproved-rule')::uuid,md5('p42-unapproved-season')::uuid,'academic','p42-unapproved',1,1,true);
insert into championship_private.award_competitions(id,season_id,domain,academic_key,academic_title,eligibility,outcome_status)
values (md5('p42-unapproved-comp')::uuid,md5('p42-unapproved-season')::uuid,'academic','p42-unapproved','Synthetic unapproved fixture','eligible','completed');
insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,category_key)
values (md5('p42-scope-unapproved')::uuid,md5('p42-unapproved-comp')::uuid,md5('p42-unapproved-season')::uuid,
  'academic',md5('p42-unapproved-rule')::uuid,'unapproved');
insert into championship_private.scope_publication_policy(scope_id,reviewer_policy,basis)
values (md5('p42-scope-unapproved')::uuid,'demo_same_admin','academic');
insert into championship_private.award_eligibility(scope_id,college_id,status)
values (md5('p42-scope-academic')::uuid,md5('p42-other-provenance')::uuid,'eligible');

create function pg_temp.p42_input(scope text,place integer,college_slugs text[],case_name text default 'valid') returns jsonb
language sql as $$
  select jsonb_build_object('scopeId',md5('p42-scope-'||scope)::uuid,'outcome',jsonb_build_object('placement',place,
    'collegeIds',(select jsonb_agg(c.id order by i.ordinality) from unnest(college_slugs) with ordinality i(slug,ordinality)
      join public.colleges c on c.slug=i.slug),'rationale','Synthetic placements',
    'evidence',case when scope in ('sports','cross','decisive') then
      (select jsonb_agg(jsonb_build_object('matchId',md5('p42-match-'||k)::uuid,'revisionNo',case when case_name='draft' then 1 else 2 end))
        from unnest(case when scope='cross' then array['wrong'] when scope='decisive' or case_name='partial' then array['a'] else array['a','b'] end) refs(k))
      else jsonb_build_object('description',case when case_name='blank' then '   ' else 'Synthetic judging record' end,
        'sourceRef','Synthetic example source','sha256',repeat('a',64)) end));
$$;

create temporary table p42_records(key text primary key,value jsonb);
grant select,insert,update on p42_records to authenticated;
create function pg_temp.p42_version(key_name text) returns jsonb language sql as $$
  select jsonb_build_object('id',value->'id','expectedVersion',value->'version') from p42_records where key=key_name;
$$;
create function pg_temp.p42_ready(input jsonb) returns jsonb language plpgsql as $$
declare c jsonb;
begin
  c:=public.create_championship_award_draft(gen_random_uuid(),input);
  c:=public.submit_championship_award_draft(gen_random_uuid(),jsonb_build_object('id',c->'id','expectedVersion',c->'version'));
  return public.review_championship_award_outcome(gen_random_uuid(),jsonb_build_object('id',c->'id','expectedVersion',c->'version',
    'decision','approve','reason','Synthetic review'));
end $$;

set local role anon;
select throws_ok($$select public.create_championship_award_draft(gen_random_uuid(),'{}')$$,'42501',null,'anonymous mutation denied');
reset role;
set local role service_role;
select throws_ok($$select public.read_championship_award_candidate(gen_random_uuid())$$,'42501',null,'service role has no award RPC grant');
select throws_ok($$select * from championship_private.award_ledger$$,'42501',null,'service role has no raw ledger access');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('p42-student')::uuid::text,true);
select throws_ok($$select public.create_championship_award_draft(gen_random_uuid(),'{}')$$,'PT403',null,'student mutation denied');
select throws_ok($$select public.list_championship_award_candidates('{}')$$,'PT403',null,'student cannot list candidates');
select set_config('request.jwt.claim.sub',md5('p42-actor')::uuid::text,true);
select throws_ok($$select * from championship_private.award_candidates$$,'42501',null,'admin has no raw tables');
select is(public.calculate_championship_award(pg_temp.p42_input('academic',1,array['shaw']))#>>'{credits,0,points}',
  '100.000000','exclusive placement calculates configured points');
select is(public.calculate_championship_award(pg_temp.p42_input('academic',1,array['shaw','muse']))#>>'{credits,0,points}',
  '90.000000','two-way tie averages occupied positions');
select is(public.calculate_championship_award(pg_temp.p42_input('academic',2,array['shaw','muse','ling']))#>>'{credits,0,points}',
  '33.666667','three-way second place tie rounds identically');
select is(public.calculate_championship_award(pg_temp.p42_input('academic',2,array['shaw','muse','ling']))->'occupiedPositions',
  '[2,3,4]'::jsonb,'three-way second place tie reserves 2–4');
select is(public.calculate_championship_award(pg_temp.p42_input('academic',5,array['shaw']))#>>'{credits,0,points}',
  '0.000000','explicit zero placement is allowed');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('academic',5,array['shaw','muse']))$$,
  'PT422',null,'missing placement position rejected');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('academic',1,array['shaw','shaw']))$$,
  'PT422',null,'duplicate recipient rejected');
select throws_ok($$select public.calculate_championship_award(jsonb_set(pg_temp.p42_input('academic',1,array['shaw']),
  '{outcome,points}','10000'))$$,'PT422',null,'no caller-supplied credit amount');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('academic',1,array['shaw'],'blank'))$$,
  'PT422',null,'academic evidence cannot be whitespace');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('academic',1,array['p42-other-provenance']))$$,
  'PT422',null,'an eligible row cannot mix demo and official college provenance');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('unapproved',1,array['p42-other-provenance']))$$,
  'PT409',null,'an official award fails closed without approved official independence and evidence policy');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('sports',1,array['shaw'],'draft'))$$,
  'PT409',null,'draft sports revisions rejected');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('sports',1,array['shaw'],'partial'))$$,
  'PT422',null,'incomplete tournament manifest rejected');
select throws_ok($$select public.calculate_championship_award(pg_temp.p42_input('cross',1,array['shaw']))$$,
  'PT422',null,'cross-edition evidence rejected even if configured');
select is(public.calculate_championship_award(pg_temp.p42_input('decisive',1,array['shaw']))->>'placement','1','explicit decisive fixture is accepted');

insert into p42_records values ('draft',public.create_championship_award_draft(gen_random_uuid(),pg_temp.p42_input('academic',1,array['shaw'])));
select is((select value->>'state' from p42_records where key='draft'),'draft','created private draft');
select throws_ok($$select public.publish_championship_award(gen_random_uuid(),pg_temp.p42_version('draft'))$$,
  'PT409',null,'draft cannot publish');
update p42_records set value=public.update_championship_award_draft(gen_random_uuid(),pg_temp.p42_version('draft')||
  jsonb_build_object('outcome',pg_temp.p42_input('academic',2,array['shaw','muse','ling'])->'outcome')) where key='draft';
update p42_records set value=public.submit_championship_award_draft(gen_random_uuid(),pg_temp.p42_version('draft')) where key='draft';
update p42_records set value=public.review_championship_award_outcome(gen_random_uuid(),pg_temp.p42_version('draft')||
  '{"decision":"reject","reason":"Synthetic rejection"}') where key='draft';
select is((select value->>'state' from p42_records where key='draft'),'rejected','rejection recorded');
select throws_ok($$select public.publish_championship_award(gen_random_uuid(),pg_temp.p42_version('draft'))$$,
  'PT409',null,'rejected outcome cannot publish');
insert into p42_records values('academic',pg_temp.p42_ready(pg_temp.p42_input('academic',2,array['shaw','muse','ling'])));
select is((select value#>>'{calculation,roundingResidual}' from p42_records where key='academic'),'0.000001','rounding residue is auditable');
update p42_records set value=public.update_championship_award_draft(gen_random_uuid(),pg_temp.p42_version('academic')||
  jsonb_build_object('outcome',pg_temp.p42_input('academic',1,array['shaw'])->'outcome')) where key='academic';
select throws_ok($$select public.publish_championship_award(gen_random_uuid(),pg_temp.p42_version('academic'))$$,
  'PT409',null,'changing approved material clears approval');

insert into p42_records values ('ind',public.create_championship_award_draft(gen_random_uuid(),pg_temp.p42_input('independent',1,array['muse'])));
update p42_records set value=public.submit_championship_award_draft(gen_random_uuid(),pg_temp.p42_version('ind')) where key='ind';
select throws_ok($$select public.review_championship_award_outcome(gen_random_uuid(),pg_temp.p42_version('ind')||
  '{"decision":"approve","reason":"Synthetic review"}')$$,'PT403',null,'independent review rejects creator');
select set_config('request.jwt.claim.sub',md5('p42-reviewer')::uuid::text,true);
update p42_records set value=public.review_championship_award_outcome(gen_random_uuid(),pg_temp.p42_version('ind')||
  '{"decision":"approve","reason":"Synthetic review"}') where key='ind';
select throws_ok($$select public.publish_championship_award(gen_random_uuid(),pg_temp.p42_version('ind'))$$,
  'PT403',null,'independent reviewer cannot publish');
select set_config('request.jwt.claim.sub',md5('p42-actor')::uuid::text,true);
insert into p42_records values('posted',public.publish_championship_award(md5('p42-publish')::uuid,pg_temp.p42_version('ind')));
select is(public.publish_championship_award(md5('p42-publish')::uuid,pg_temp.p42_version('ind')),
  (select value from p42_records where key='posted'),'identical authorized retry returns stored receipt');
select throws_ok($$select public.publish_championship_award(md5('p42-publish')::uuid,pg_temp.p42_version('ind')||'{"expectedVersion":100}')$$,
  'PT409',null,'same request cannot be replayed with different input');
select is(public.read_championship_award_candidate((select (value->>'id')::uuid from p42_records where key='ind'))->>'state',
  'published','administrator reads published candidate');
select is(jsonb_array_length(public.list_championship_award_candidates(pg_temp.p42_input('academic',1,array['shaw']) - 'outcome'
  || '{"limit":1}')->'items'),1,'administrator can read bounded candidate list');

insert into p42_records values ('sports',pg_temp.p42_ready(pg_temp.p42_input('sports',1,array['shaw','muse'])));
select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-a')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',2,'homeScore',1,'awayScore',4,'reason','Synthetic correction'));
select throws_ok($$select public.publish_championship_award(gen_random_uuid(),pg_temp.p42_version('sports'))$$,
  'PT409',null,'result correction invalidates stale review');

insert into p42_records values('replacement',public.create_championship_award_draft(gen_random_uuid(),
  pg_temp.p42_input('independent',1,array['shaw']) || (select jsonb_build_object('replacesGroupId',value->'groupId') from p42_records where key='posted')));
update p42_records set value=public.submit_championship_award_draft(gen_random_uuid(),pg_temp.p42_version('replacement')) where key='replacement';
select set_config('request.jwt.claim.sub',md5('p42-reviewer')::uuid::text,true);
update p42_records set value=public.review_championship_award_outcome(gen_random_uuid(),pg_temp.p42_version('replacement')||
  '{"decision":"approve","reason":"Synthetic replacement review"}') where key='replacement';
select set_config('request.jwt.claim.sub',md5('p42-actor')::uuid::text,true);
select throws_ok($$select public.replace_championship_award(gen_random_uuid(),pg_temp.p42_version('replacement')||
  '{"expectedGroupVersion":2,"reason":"Synthetic replacement"}')$$,'PT409',null,'replacement rejects stale original version');
reset role;
create function pg_temp.reject_replacement_credit() returns trigger language plpgsql as $$
begin
  if new.kind='credit' and current_setting('p42.fail_credit',true)='yes' then
    raise sqlstate 'PT422';
  end if;
  return new;
end $$;
create trigger award_test_fail_after_reversal before insert on championship_private.award_ledger
for each row execute function pg_temp.reject_replacement_credit();
select set_config('p42.fail_credit','yes',true);
set local role authenticated;
select throws_ok($$select public.replace_championship_award(md5('p42-failed-replace')::uuid,pg_temp.p42_version('replacement')||
  '{"expectedGroupVersion":1,"reason":"Synthetic replacement"}')$$,'PT422',null,'forced failure after reversal rolls back replacement');
reset role;
select ok(not exists (select 1 from public.admin_audit_log where request_id=md5('p42-failed-replace')::uuid)
  and not exists (select 1 from championship_private.publication_batches where request_id=md5('p42-failed-replace')::uuid),
  'failed replacement retains neither receipt nor batch');
select ok(exists (select 1 from championship_private.occupied_positions where released_batch_id is null
  and group_id=(select (value->>'groupId')::uuid from p42_records where key='posted'))
  and not exists (select 1 from championship_private.award_ledger where kind='reversal'
  and group_id=(select (value->>'groupId')::uuid from p42_records where key='posted')),
  'original positions and ledger remain unchanged after failed replacement');
select set_config('p42.fail_credit','no',true);
set local role authenticated;
insert into p42_records values('replaced',public.replace_championship_award(gen_random_uuid(),pg_temp.p42_version('replacement')||
  '{"expectedGroupVersion":1,"reason":"Synthetic replacement"}'));
select is((select value->'reversedGroupId' from p42_records where key='replaced'),
  (select value->'groupId' from p42_records where key='posted'),'replacement identifies original group');
insert into p42_records values('reversed',public.reverse_championship_award(gen_random_uuid(),
  (select jsonb_build_object('groupId',value->'groupId','expectedGroupVersion',1,'reason','Synthetic reversal') from p42_records where key='replaced')));
select is((select jsonb_array_length(value->'reversedEntryIds') from p42_records where key='reversed'),1,'full reversal compensates exact credit');
select throws_ok($$select public.reverse_championship_award(gen_random_uuid(),
  (select jsonb_build_object('groupId',value->'groupId','expectedGroupVersion',1,'reason','Already reversed')
   from p42_records where key='replaced'))$$,'PT409',null,'different request cannot reverse twice');
select lives_ok('set constraints all immediate','deferred validation also works after the RPC returns to the authenticated role');
reset role;
set constraints all immediate;

select is((select count(*) from championship_private.award_ledger l join championship_private.award_scopes s on s.id=l.scope_id
  where s.category_key='independent'),4::bigint,'two credits and two reversals remain immutable history');
select is((select count(*) from championship_private.academic_evidence where integrity_sha256=repeat('a',64)),2::bigint,
  'academic versions preserve reviewed integrity references');
select ok(not exists (select 1 from championship_private.occupied_positions p join championship_private.award_scopes s on s.id=p.scope_id
  where s.category_key='independent' and p.released_batch_id is null),'reversal releases the position without deleting it');
update public.profiles set role='student' where id=md5('p42-actor')::uuid;
set local role authenticated;
select throws_ok($$select public.publish_championship_award(md5('p42-publish')::uuid,pg_temp.p42_version('ind'))$$,
  'PT403',null,'authorization precedes receipt replay after demotion');
select throws_ok($$select public.list_championship_reconciliation_cases('{}')$$,'PT403',null,'demoted student cannot read review queue');
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),'{}')$$,'PT403',null,'student cannot write decisions');
reset role;

-- Phase 4.3 uses the same seeded catalog and the actual award-management RPCs.
set constraints all deferred;
create function pg_temp.p43_case(k text) returns jsonb language sql as $$
  select public.list_championship_reconciliation_cases(jsonb_build_object('groupId',value->'groupId','status','all'))#>'{items,0}'
  from p42_records where key=k;
$$;
create function pg_temp.p43_reconcile(row_data jsonb, choice text) returns jsonb language sql as $$
  select jsonb_build_object('groupId',row_data->'groupId','expectedToken',row_data->'expectedToken',
    'decision',choice,'reason','Synthetic reconciliation review');
$$;
create function pg_temp.p43_publish(input jsonb) returns jsonb language plpgsql as $$
declare c jsonb := pg_temp.p42_ready(input);
begin return public.publish_championship_award(gen_random_uuid(),jsonb_build_object('id',c->'id','expectedVersion',c->'version')); end $$;
create function pg_temp.p43_sports(k text) returns jsonb language sql as $$
  select jsonb_set(pg_temp.p42_input(k,1,array['shaw','muse']),'{outcome,evidence,0,revisionNo}','3');
$$;
set local role anon;
select throws_ok($$select public.list_championship_reconciliation_cases('{}')$$,'42501',null,'anonymous cannot execute reconciliation reads');
reset role;
set local role service_role;
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),'{}')$$,'42501',null,'service role cannot reconcile');
select throws_ok($$select * from championship_private.reconciliation_decisions$$,'42501',null,'service role cannot read decision history');
reset role;
update public.profiles set role='administrator' where id=md5('p42-actor')::uuid;
set local role authenticated;
select throws_ok($$select * from championship_private.academic_evidence_versions$$,'42501',null,'admin has no direct evidence access');
insert into p42_records values ('rs',pg_temp.p43_publish(pg_temp.p43_sports('sports'))),
  ('rd',pg_temp.p43_publish(pg_temp.p43_sports('decisive'))),
  ('ra',pg_temp.p43_publish(pg_temp.p42_input('academic',2,array['shaw','muse','ling'])));
select is(pg_temp.p43_case('rs')->>'status','current','unchanged tournament evidence is current');
select is(pg_temp.p43_case('ra')->>'status','current','unchanged academic evidence is current');
select throws_ok($$select public.create_championship_academic_evidence_draft(gen_random_uuid(),
  jsonb_build_object('groupId',pg_temp.p43_case('rs')->'groupId','outcome',pg_temp.p42_input('academic',1,array['shaw'])->'outcome'))$$,
  'PT422',null,'a sports award cannot acquire academic successor evidence');
select throws_ok($$select public.create_championship_academic_evidence_draft(gen_random_uuid(),
  jsonb_build_object('groupId',pg_temp.p43_case('ra')->'groupId','outcome',pg_temp.p42_input('academic',1,array['p42-other-provenance'])->'outcome'))$$,
  'PT422',null,'an academic successor cannot mix recipient provenance');
select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-a')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',3,'homeScore',4,'awayScore',1,'reason','Synthetic repeated correction'));
select is(pg_temp.p43_case('rs')->'reasonCodes','["sports_result_superseded"]'::jsonb,'correction to one tournament fixture flags group');
select is(pg_temp.p43_case('rd')->>'status','outstanding','same correction flags another award group');
select is(jsonb_array_length(public.list_championship_reconciliation_cases(jsonb_build_object('domain','sports','limit',1,
  'reasonCode','sports_result_superseded'))->'items'),1,'paginated list returns bounded first page');
select ok(public.list_championship_reconciliation_cases('{"domain":"sports","limit":1}')->>'nextAfterId' is not null,
  'paginated list exposes continuation when another group is flagged');
insert into p42_records values ('stale-review',pg_temp.p43_case('rs'));
select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-b')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',2,'homeScore',5,'awayScore',1,'reason','Synthetic second fixture correction'));
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),
  pg_temp.p43_reconcile((select value from p42_records where key='stale-review'),'confirm'))$$,'PT409',null,'stale confirmation is rejected');
insert into p42_records values ('confirm-input',pg_temp.p43_reconcile(pg_temp.p43_case('rs'),'confirm'));
insert into p42_records values ('confirmed',public.reconcile_championship_award(md5('p43-confirm')::uuid,
  (select value from p42_records where key='confirm-input')));
select is(public.reconcile_championship_award(md5('p43-confirm')::uuid,(select value from p42_records where key='confirm-input')),
  (select value from p42_records where key='confirmed'),'authorized exact retry returns original decision');
select is(pg_temp.p43_case('rs')->>'status','resolved','confirmation resolves the current reviewed revisions');
select ok(pg_temp.p43_case('rs')->'originalEvidence'<>pg_temp.p43_case('rs')->'lastReviewedEvidence',
  'new evidence is retained separately from original evidence');
select is(pg_temp.p43_case('rs')->>'pointsTotal','180.000000','confirmation preserves posted points');
select is(pg_temp.p43_case('rd')->>'status','outstanding','a different group is still outstanding');
select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p42-match-b')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',3,'homeScore',6,'awayScore',1,'reason','Synthetic reopen'));
select is(pg_temp.p43_case('rs')->>'status','outstanding','later correction reopens a confirmed group');
select public.reconcile_championship_award(gen_random_uuid(),pg_temp.p43_reconcile(pg_temp.p43_case('rd'),'reverse'));
select is(pg_temp.p43_case('rd')->>'status','inactive','whole-group reversal removes the award from outstanding review');

insert into p42_records values ('academic-draft',public.create_championship_academic_evidence_draft(gen_random_uuid(),
  jsonb_build_object('groupId',pg_temp.p43_case('ra')->'groupId','outcome',pg_temp.p42_input('academic',2,array['shaw','muse','ling'])->'outcome')));
select is(pg_temp.p43_case('ra')->>'status','current','unapproved evidence does not supersede the original');
update p42_records set value=public.approve_championship_academic_evidence_version(gen_random_uuid(),
  jsonb_build_object('id',value->'id','reason','Synthetic academic evidence approval')) where key='academic-draft';
select is(pg_temp.p43_case('ra')->'reasonCodes','["academic_evidence_superseded"]'::jsonb,'approved academic successor flags an existing award');
select is(public.read_championship_academic_evidence_version((select (value->>'id')::uuid from p42_records where key='academic-draft'))->>'approvedBy',
  md5('p42-actor')::uuid::text,'academic evidence version preserves reviewer attestation');
select public.reconcile_championship_award(gen_random_uuid(),pg_temp.p43_reconcile(pg_temp.p43_case('ra'),'confirm'));
select is(pg_temp.p43_case('ra')->>'status','resolved','unchanged academic placement can be confirmed');
insert into p42_records values ('changed-academic',public.create_championship_academic_evidence_draft(gen_random_uuid(),
  jsonb_build_object('groupId',pg_temp.p43_case('ra')->'groupId','previousVersionId',pg_temp.p43_case('ra')#>'{currentEvidence,versionId}',
    'outcome',pg_temp.p42_input('academic',2,array['muse'])->'outcome')));
update p42_records set value=public.approve_championship_academic_evidence_version(gen_random_uuid(),
  jsonb_build_object('id',value->'id','reason','Synthetic changed academic placement')) where key='changed-academic';
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),pg_temp.p43_reconcile(pg_temp.p43_case('ra'),'confirm'))$$,
  'PT409',null,'changed academic recipients cannot be confirmed with no point changes');
insert into p42_records values ('ra-approval',pg_temp.p42_ready(pg_temp.p42_input('academic',2,array['muse'])||
  jsonb_build_object('replacesGroupId',pg_temp.p43_case('ra')->'groupId')));
insert into p42_records values ('replace-input',pg_temp.p43_reconcile(pg_temp.p43_case('ra'),'replace')||
  (select jsonb_build_object('candidateId',value->'id','expectedCandidateVersion',value->'version') from p42_records where key='ra-approval'));
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),
  (select value from p42_records where key='replace-input') ||
  (select jsonb_build_object('candidateId',value->'id','expectedCandidateVersion',value->'version') from p42_records where key='replacement'))$$,
  'PT422',null,'a replacement candidate from another competition scope cannot reconcile this group');
select set_config('p42.fail_credit','yes',true);
select throws_ok($$select public.reconcile_championship_award(md5('p43-failed-replacement')::uuid,
  (select value from p42_records where key='replace-input'))$$,'PT422',null,'failure after reversal rolls back the reconciliation');
select is(pg_temp.p43_case('ra')->>'status','outstanding','failed replacement leaves original review open');
select set_config('p42.fail_credit','no',true);
insert into p42_records values ('ra-replaced',public.reconcile_championship_award(gen_random_uuid(),
  (select value from p42_records where key='replace-input')));
select is(pg_temp.p43_case('ra')->>'status','inactive','successful replacement retires the original group');
select ok((select value->>'replacementGroupId' is not null from p42_records where key='ra-replaced'),'successful reconciliation links replacement');
select lives_ok('set constraints all immediate','reconciliation batches validate under authenticated caller');
reset role;
select ok(not exists (select 1 from public.admin_audit_log where request_id=md5('p43-failed-replacement')::uuid),
  'failed reconciliation has no replay receipt');
select is((select count(*) from championship_private.award_ledger where kind='credit'
  and group_id=(select (value->>'groupId')::uuid from p42_records where key='rs')),2::bigint,'confirmation never adds ledger rows');
select ok(championship_private.has_outstanding_award_reconciliation(
  (select id from public.seasons where name='Demo 2026'),p_domain=>'sports'),'Phase 4.4 helper sees a reopened sports scope');
select ok(not championship_private.has_outstanding_award_reconciliation(
  (select id from public.seasons where name='Demo 2026'),p_domain=>'academic'),'Phase 4.4 helper excludes reversed academic groups');
select ok((select prosecdef and proconfig=array['search_path=""'] and pg_get_userbyid(proowner)='postgres'
  from pg_proc where oid='championship_private.validate_outcome()'::regprocedure),
  'deferred validator is owner-privileged with a fixed empty path');
select ok(not exists (select 1 from pg_proc p cross join (values('anon'),('authenticated'),('service_role')) a(role)
  where p.oid='championship_private.validate_outcome()'::regprocedure and has_function_privilege(a.role,p.oid,'execute')),
  'API roles may not invoke owner-privileged deferred validation directly');
update championship_private.scope_publication_policy set basis='decisive_match',required_match_ids=array[md5('p42-match-a')::uuid]
  where scope_id=md5('p42-scope-sports')::uuid;
set local role authenticated;
select ok(pg_temp.p43_case('rs')->'reasonCodes' ? 'sports_manifest_changed','new manifest is flagged independently of revision changes');
reset role;
update championship_private.scope_publication_policy set basis='tournament',
  required_match_ids=array[md5('p42-match-a')::uuid,gen_random_uuid()] where scope_id=md5('p42-scope-sports')::uuid;
set local role authenticated;
select ok(pg_temp.p43_case('rs')->'reasonCodes' ? 'sports_evidence_unavailable','manifest with no current final is reported unavailable');
reset role;
update championship_private.scope_publication_policy set basis='tournament',
  required_match_ids=array[md5('p42-match-a')::uuid,md5('p42-match-b')::uuid] where scope_id=md5('p42-scope-sports')::uuid;
update public.matches set visibility='draft',published_at=null where id=md5('p42-match-a')::uuid;
set local role authenticated;
select ok(pg_temp.p43_case('rs')->'reasonCodes' ? 'sports_evidence_ineligible','an unpublished fixture separately flags ineligible evidence');
select throws_ok($$select public.reconcile_championship_award(gen_random_uuid(),pg_temp.p43_reconcile(pg_temp.p43_case('rs'),'confirm'))$$,
  'PT409',null,'no-change confirmation cannot clear a separate eligibility issue');
reset role;
update public.matches set visibility='published',published_at=now() where id=md5('p42-match-a')::uuid;
update championship_private.rule_releases set status='retired' where id=md5('p42-rule-sports')::uuid;
set local role authenticated;
select public.reconcile_championship_award(gen_random_uuid(),pg_temp.p43_reconcile(pg_temp.p43_case('rs'),'confirm'));
select public.archive_competition(gen_random_uuid(),jsonb_build_object('id',md5('p42-edition-a')::uuid,
  'expectedVersion',1,'reason','Synthetic archive'));
select is(pg_temp.p43_case('rs')->>'status','resolved','archive and retired scoring release preserve reviewed valid history');
reset role;
insert into private.match_score_profile_suspensions(profile_id,suspended_at,suspended_by,reason)
values (md5('p42-profile')::uuid,now(),md5('p42-actor')::uuid,'Synthetic historical suspension');
set local role authenticated;
select is(pg_temp.p43_case('rs')->>'status','resolved','score-profile suspension does not make historical evidence stale');
reset role;
update public.profiles set role='student' where id=md5('p42-actor')::uuid;
set local role authenticated;
select throws_ok($$select public.reconcile_championship_award(md5('p43-confirm')::uuid,
  (select value from p42_records where key='confirm-input'))$$,'PT403',null,'demotion blocks retrieval of a reconciliation receipt');
reset role;
select * from finish();
rollback;
