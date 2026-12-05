begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(66);

insert into auth.users(id,email,email_confirmed_at)
select md5('p41-' || tag)::uuid,'phase41-' || tag || '@example.test',now()
from (values ('creator'),('reviewer'),('publisher'),('student')) ids(tag);
update public.profiles set role = 'administrator'
where id in (md5('p41-creator')::uuid,md5('p41-reviewer')::uuid,md5('p41-publisher')::uuid);
select set_config('request.jwt.claim.sub',md5('p41-publisher')::uuid::text,true);

select is((select count(*) from championship_private.rule_releases),0::bigint,'foundation seeds no scoring releases');
select is((select count(*) from championship_private.award_ledger),0::bigint,'foundation seeds no points');

insert into public.seasons(id,name,starts_at,ends_at,is_active,is_demo)
values (md5('p41-season')::uuid,'Synthetic Phase 4.1 season',now(),now()+interval '1 year',false,true);

create function pg_temp.p41_rule(label text, domain text, version integer, season uuid) returns void
language sql as $$
  insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
  values (md5('p41-rule-' || label)::uuid,season,domain,'p41-test',version,3,true);
  insert into championship_private.placement_values
  select md5('p41-rule-' || label)::uuid,placement,points
  from (values (1,100.000000),(2,75.000000),(3,42.000001)) v(placement,points);
$$;
create function pg_temp.p41_activate(label text) returns void language sql as $$
  update championship_private.rule_releases set status='approved',approval_ref='Synthetic pgTAP schedule',
    approved_by=auth.uid() where id=md5('p41-rule-' || label)::uuid;
  update championship_private.rule_releases set status='active' where id=md5('p41-rule-' || label)::uuid;
$$;
select pg_temp.p41_rule('academic','academic',1,id),pg_temp.p41_rule('sports','sports',1,id),
  pg_temp.p41_rule('academic-v2','academic',2,id) from public.seasons where name='Demo 2026';
select pg_temp.p41_rule('other','academic',1,md5('p41-season')::uuid);

select throws_ok($$update championship_private.rule_releases set status='active' where id=md5('p41-rule-academic')::uuid$$,
  'PT409',null,'cannot activate without approved transition');
select throws_ok($$update championship_private.rule_releases set tie_policy='shared_place' where id=md5('p41-rule-academic')::uuid$$,
  'PT409',null,'tie policy cannot switch to shared-place scoring');
select throws_ok($$insert into championship_private.rule_releases(season_id,domain,rule_key,version,max_tie_size,
  contributes_to_overall,status) select id,'academic','unexpected',1,3,true,'active' from public.seasons where is_active$$,
  'PT409',null,'even a trusted write cannot insert an active rule directly');
select pg_temp.p41_activate('academic'),pg_temp.p41_activate('sports'),pg_temp.p41_activate('other');
select is((select count(*) from championship_private.rule_releases where domain='academic' and rule_key='p41-test'),3::bigint,
  'academic rule has multiple versions and a separate season');
select is((select count(*) from championship_private.rule_releases where status='active' and domain='sports'),1::bigint,
  'sports release has an independent active namespace');
select is((select points::text from championship_private.placement_values where rule_release_id=md5('p41-rule-academic')::uuid
  and placement=3),'42.000001','configured values retain six decimal places');
select throws_ok($$select pg_temp.p41_activate('academic-v2')$$,'23505',null,'only one version is active for a key');
select throws_ok($$update championship_private.placement_values set points=10 where rule_release_id=md5('p41-rule-academic')::uuid$$,
  'PT409',null,'approved placement values cannot change');
select throws_ok($$update championship_private.rule_releases set contributes_to_overall=false where id=md5('p41-rule-academic')::uuid$$,
  'PT409',null,'overall contribution policy stays pinned');
select throws_ok($$delete from championship_private.rule_releases where id=md5('p41-rule-academic')::uuid$$,
  'PT409',null,'approved version cannot be deleted');

insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('p41-match-profile')::uuid,id,'p41-test',1,'integer_pair','Synthetic counts',0,9,true,false,true,
  'Synthetic pgTAP score profile',true from public.sports where slug='demo-basketball';
insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('p41-edition')::uuid,s.id,c.id,'p41-awards','Synthetic award fixtures','测试', 'published',now(),true
from public.seasons s cross join public.competition_series c where s.name='Demo 2026' and c.slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('p41-division')::uuid,md5('p41-edition')::uuid,id,'p41-test' from public.sports where slug='demo-basketball';
insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('p41-match-' || code)::uuid,slot.competition_id,slot.id,'p41-' || code,home.id,away.id,
  s.starts_at+interval '1 day','completed','published',now(),true
from (values ('a'),('b')) f(code) cross join public.competition_sports slot
join public.competitions c on c.id=slot.competition_id join public.seasons s on s.id=c.season_id
join public.colleges home on home.slug='shaw' join public.colleges away on away.slug='muse'
where slot.id=md5('p41-division')::uuid;
set local role authenticated;
select public.save_match_score(gen_random_uuid(),jsonb_build_object('matchId',md5('p41-match-' || code)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',0,'kind','draft','homeScore',3,'awayScore',1)) from (values ('a'),('b')) f(code);
select public.publish_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p41-match-' || code)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1)) from (values ('a'),('b')) f(code);
reset role;

insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,academic_key,academic_title,
  eligibility,outcome_status)
select md5('p41-comp-' || scope)::uuid,case when scope='other' then md5('p41-season')::uuid else s.id end,
  case when scope='sports' then 'sports' else 'academic' end,
  case when scope='sports' then md5('p41-edition')::uuid end,
  case when scope<>'sports' then 'p41-' || scope end,case when scope<>'sports' then 'Synthetic academic contest' end,
  'eligible','completed'
from (values ('sports'),('academic'),('independent'),('other')) scopes(scope)
cross join public.seasons s where s.name='Demo 2026';
insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
select md5('p41-scope-' || scope)::uuid,c.id,c.season_id,c.domain,
  md5('p41-rule-' || case when scope='independent' then 'academic' else scope end)::uuid,
  case when scope='sports' then md5('p41-division')::uuid end,'test-placement'
from (values ('sports'),('academic'),('independent'),('other')) scopes(scope)
join championship_private.award_competitions c on c.id=md5('p41-comp-' || scope)::uuid;
insert into championship_private.award_eligibility
select s.id,c.id,'eligible' from championship_private.award_scopes s
cross join public.colleges c where c.slug in ('shaw','muse','ling');
insert into championship_private.award_slots
select s.id,s.rule_release_id,v.placement from championship_private.award_scopes s
join championship_private.placement_values v on v.rule_release_id=s.rule_release_id;

create function pg_temp.p41_batch(scope_name text,label text) returns uuid language plpgsql as $$
declare batch_id uuid := md5('p41-batch-' || label)::uuid;
begin
  insert into public.admin_audit_log(id,actor_id,action,entity_type,entity_id,request_id,request_fingerprint)
  values (md5('p41-audit-' || label)::uuid,auth.uid(),'publish_championship_award','championship_award_batch',
    batch_id,md5('p41-request-' || label)::uuid,'synthetic fixture');
  insert into championship_private.publication_batches(id,scope_id,request_id,publication_audit_id,published_by)
  values (batch_id,md5('p41-scope-' || scope_name)::uuid,md5('p41-request-' || label)::uuid,
    md5('p41-audit-' || label)::uuid,auth.uid());
  return batch_id;
end $$;

create function pg_temp.p41_group(scope_name text,label text,place integer,college_slugs text[],evidence_path text,
  credit numeric default null,replace_label text default null,batch_label text default null)
returns void language plpgsql as $$
declare
  scope championship_private.award_scopes;
  gid uuid := md5('p41-group-' || label)::uuid;
  bid uuid;
  points_for_place numeric;
begin
  set constraints all deferred;
  select * into strict scope from championship_private.award_scopes where id=md5('p41-scope-' || scope_name)::uuid;
  if batch_label is null then bid:=pg_temp.p41_batch(scope_name,label);
  else bid:=md5('p41-batch-' || batch_label)::uuid;
  end if;
  insert into championship_private.outcome_groups(id,scope_id,rule_release_id,placement,recipient_count,batch_id,
    replaces_group_id,created_by,created_at,reviewed_by,reviewed_at)
  values (gid,scope.id,scope.rule_release_id,place,cardinality(college_slugs),bid,
    md5('p41-group-' || replace_label)::uuid,md5('p41-creator')::uuid,now(),md5('p41-reviewer')::uuid,now());
  insert into championship_private.occupied_positions(group_id,scope_id,placement)
  select gid,scope.id,occupied from generate_series(place,place+cardinality(college_slugs)-1) occupied
  where evidence_path <> 'missing-position' or occupied=place;
  insert into championship_private.award_recipients select gid,scope.id,id from public.colleges where slug=any(college_slugs);
  if evidence_path in ('sports','draft-revision') then
    insert into championship_private.match_evidence(group_id,match_id,revision_no)
    select gid,md5('p41-match-' || code)::uuid,case when evidence_path='sports' then 2 else 1 end
    from (values ('a'),('b')) refs(code);
  elsif evidence_path='academic' then
    insert into championship_private.academic_evidence values (gid,'Synthetic reviewed placement','Synthetic judging record');
  end if;
  select round(avg(v.points),6) into points_for_place from championship_private.placement_values v
  where v.rule_release_id=scope.rule_release_id and v.placement between place and place+cardinality(college_slugs)-1;
  insert into championship_private.award_ledger(batch_id,group_id,scope_id,rule_release_id,college_id,kind,points)
  select bid,gid,scope.id,scope.rule_release_id,id,'credit',coalesce(credit,points_for_place)
  from public.colleges where slug=any(college_slugs);
  update championship_private.outcome_groups set sealed_at=statement_timestamp() where id=gid;
  set constraints all immediate;
  set constraints all deferred;
end $$;

select lives_ok($$select pg_temp.p41_group('sports','two',1,array['shaw','muse'],'sports')$$,'two tied sports colleges publish');
select is((select count(*) from championship_private.match_evidence where group_id=md5('p41-group-two')::uuid
  and revision_no=2),2::bigint,'tournament references two exact final revisions');
select is((select min(points)::text from championship_private.award_ledger where group_id=md5('p41-group-two')::uuid),
  '87.500000','equal two-way credits use occupied positions');
select throws_ok($$select pg_temp.p41_group('sports','duplicate-first',1,array['shaw'],'sports')$$,
  '23505',null,'another college outcome cannot occupy first');
select throws_ok($$select pg_temp.p41_group('sports','duplicate-second',2,array['shaw'],'sports')$$,
  '23505',null,'the first-place tie also reserves second');
select lives_ok($$select pg_temp.p41_group('academic','three',1,array['shaw','muse','ling'],'academic')$$,
  'three tied academic recipients can publish without a match');
select is((select count(*) from championship_private.occupied_positions where group_id=md5('p41-group-three')::uuid),
  3::bigint,'three-way tie reserves all three occupied positions');
select is((select min(points)::text from championship_private.award_ledger where group_id=md5('p41-group-three')::uuid),
  '72.333334','three-way average uses numeric rounding to six places');
select ok((select e.source_ref is not null and g.reviewed_by=md5('p41-reviewer')::uuid and g.created_by=md5('p41-creator')::uuid
  and b.published_by=md5('p41-publisher')::uuid from championship_private.academic_evidence e
  join championship_private.outcome_groups g on g.id=e.group_id join championship_private.publication_batches b on b.id=g.batch_id
  where g.id=md5('p41-group-three')::uuid),'academic outcome records evidence and distinct creator, reviewer, and publisher');
select throws_ok($$select pg_temp.p41_group('independent','no-evidence',1,array['shaw'],'none')$$,
  'PT422',null,'an academic outcome cannot seal with missing evidence');
select throws_ok($$select pg_temp.p41_group('independent','cross-domain',1,array['shaw'],'sports')$$,
  'PT422',null,'academic outcomes cannot use match evidence');
select throws_ok($$select pg_temp.p41_group('sports','cross-sports',3,array['shaw'],'academic')$$,
  'PT422',null,'sports outcomes cannot use academic evidence');
select throws_ok($$select pg_temp.p41_group('sports','draft-revision',3,array['shaw'],'draft-revision')$$,
  '23503',null,'draft match revisions fail the published-kind foreign key');
select throws_ok($$select pg_temp.p41_group('independent','missing-position',1,array['shaw','muse'],'missing-position')$$,
  'PT422',null,'all occupied positions are checked at seal');
select throws_ok($$select pg_temp.p41_group('independent','wrong-credit',1,array['shaw','muse'],'academic',100)$$,
  'PT422',null,'outcome cannot seal with a wrong tie amount');
select throws_ok($$select pg_temp.p41_group('sports','nonparticipant',3,array['ling'],'sports')$$,
  'PT422',null,'sports evidence must establish recipient participation');
select throws_ok($$do $test$ begin update championship_private.award_competitions set outcome_status='forfeited'
  where id=md5('p41-comp-independent')::uuid;
  perform pg_temp.p41_group('independent','forfeit',1,array['shaw'],'academic'); end $test$;$$,
  'PT422',null,'a forfeit does not automatically allow publication');
select throws_ok($$do $test$ begin update championship_private.award_eligibility set status='disqualified'
  where scope_id=md5('p41-scope-independent')::uuid and college_id=(select id from public.colleges where slug='muse');
  perform pg_temp.p41_group('independent','disqualified',1,array['muse'],'academic'); end $test$;$$,
  'PT422',null,'a disqualified college cannot receive a new award');
select lives_ok($$select pg_temp.p41_group('independent','independent',1,array['shaw'],'academic')$$,
  'a separate competition can claim the same position');
select lives_ok($$select pg_temp.p41_group('other','independent-season',1,array['shaw'],'academic')$$,
  'a different season can claim the same position');
select throws_ok($$select pg_temp.p41_group('independent','duplicate-exclusive',1,array['muse'],'academic')$$,
  '23505',null,'exclusive placement cannot be allocated to a second college');
select throws_ok($$update championship_private.award_ledger set points=1 where kind='credit'$$,
  'PT409',null,'credit history is immutable');
select throws_ok($$delete from championship_private.outcome_groups where id=md5('p41-group-two')::uuid$$,
  'PT409',null,'a referenced outcome cannot be deleted or cascade');
select throws_ok($$delete from public.match_result_revisions where match_id=md5('p41-match-a')::uuid and revision_no=2$$,
  'PT409',null,'historical sport evidence cannot be deleted');
select throws_ok($$insert into championship_private.match_evidence(group_id,match_id,revision_no)
  values(md5('p41-group-two')::uuid,md5('p41-match-a')::uuid,2)$$,'PT409',null,'sealed outcomes cannot accept new evidence');
select throws_ok($$update championship_private.academic_evidence set description='Changed'$$,
  'PT409',null,'academic evidence history cannot be overwritten');
select throws_ok($$truncate championship_private.award_ledger$$,'PT409',null,'the ledger cannot be truncated');
select throws_ok($$select pg_temp.p41_batch('sports','two')$$,'23505',null,'request receipt and publication batch are unique');

create function pg_temp.p41_reverse(label text, mode text) returns void language plpgsql as $$
declare bid uuid := pg_temp.p41_batch('sports',label);
begin
  insert into championship_private.award_ledger(batch_id,group_id,scope_id,rule_release_id,college_id,kind,points,original_entry_id)
  select bid,group_id,scope_id,rule_release_id,college_id,'reversal',
    -points-case when mode='excess' then 1 else 0 end,
    case when mode='missing-original' then gen_random_uuid() else id end
  from championship_private.award_ledger where group_id=md5('p41-group-two')::uuid and kind='credit';
  if mode<>'without-release' then
    update championship_private.occupied_positions set released_batch_id=bid where group_id=md5('p41-group-two')::uuid;
  end if;
  if mode='replace' then
    perform pg_temp.p41_group('sports','replacement',1,array['muse'],'sports',null,'two',label);
  end if;
  set constraints all immediate;
  set constraints all deferred;
end $$;
select throws_ok($$select pg_temp.p41_reverse('excess','excess')$$,'PT422',null,'reversal cannot exceed the original credit');
select throws_ok($$select pg_temp.p41_reverse('missing','missing-original')$$,'PT422',null,'reversal must cite an existing original credit');
select throws_ok($$select pg_temp.p41_reverse('half','without-release')$$,'PT422',null,'reversal without releasing the occupied positions rolls back');
select throws_ok($test$do $b$ declare bid uuid := pg_temp.p41_batch('sports','release-only');
  begin update championship_private.occupied_positions set released_batch_id=bid
    where group_id=md5('p41-group-two')::uuid; set constraints all immediate; end $b$;$test$,
  'PT422',null,'slots cannot be released without a matching reversing batch');
select lives_ok($$select pg_temp.p41_reverse('replace','replace')$$,'authorized full reversal and replacement share a transaction');
select is((select count(*) from championship_private.occupied_positions where group_id=md5('p41-group-two')::uuid
  and released_batch_id is not null),2::bigint,'reversal retains both previously occupied positions as history');
select lives_ok($$select pg_temp.p41_group('sports','reused-second',2,array['shaw'],'sports')$$,
  'a vacated second place can be claimed after reversal');
select is((select sum(points)::text from championship_private.award_ledger where group_id=md5('p41-group-two')::uuid),
  '0.000000','original credits and exact reversal net to zero');
select throws_ok($$select pg_temp.p41_reverse('duplicate-reversal','duplicate')$$,'23505',null,'the original credit cannot be reversed twice');
select throws_ok($$delete from championship_private.award_ledger where kind='reversal'$$,'PT409',null,'reversal history is immutable');

update championship_private.rule_releases set status='retired' where id=md5('p41-rule-academic')::uuid;
select pg_temp.p41_activate('academic-v2');
select is((select count(*) from championship_private.award_ledger where rule_release_id=md5('p41-rule-academic')::uuid),
  4::bigint,'a newly active release does not rewrite old awards');

select ok((select count(*)=13 and bool_and(relrowsecurity) from pg_class
  where relnamespace='championship_private'::regnamespace and relkind='r' and relname in
  ('rule_releases','placement_values','award_competitions','award_scopes','award_eligibility','award_slots','publication_batches',
    'outcome_groups','occupied_positions','award_recipients','match_evidence','academic_evidence','award_ledger')),
  'all foundation relations have RLS enabled');
select ok(not exists (select 1 from pg_class c cross join (values ('anon'),('authenticated'),('service_role')) roles(name)
  where c.relnamespace='championship_private'::regnamespace and c.relkind='r' and
    (has_table_privilege(roles.name,c.oid,'select,insert,update,delete,truncate,references,trigger')
      or has_any_column_privilege(roles.name,c.oid,'select,insert,update,references'))),'no API role has effective table or column grants');
select ok(not exists (select 1 from pg_proc p cross join (values ('anon'),('authenticated'),('service_role')) roles(name)
  where p.pronamespace='championship_private'::regnamespace and has_function_privilege(roles.name,p.oid,'execute')),
  'no API role can invoke any award trigger helper');

set local role anon;
select throws_ok($$select * from championship_private.award_ledger$$,'42501',null,'anon cannot read ledger');
select throws_ok($$insert into championship_private.award_ledger default values$$,'42501',null,'anon cannot write ledger');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('p41-student')::uuid::text,true);
select throws_ok($$select * from championship_private.academic_evidence$$,'42501',null,'student cannot read evidence');
select throws_ok($$insert into championship_private.award_ledger default values$$,'42501',null,'student cannot write');
select set_config('request.jwt.claim.sub',md5('p41-publisher')::uuid::text,true);
select throws_ok($$select * from championship_private.award_ledger$$,'42501',null,'administrator has no browser table read');
select throws_ok($$update championship_private.award_ledger set points=10$$,'42501',null,'administrator has no browser table write');
reset role;
set local role service_role;
select throws_ok($$select * from championship_private.award_ledger$$,'42501',null,'service role cannot bypass table grants');
select throws_ok($$delete from championship_private.award_ledger$$,'42501',null,'service role cannot delete history');
reset role;
update public.profiles set role='student' where id=md5('p41-publisher')::uuid;
select throws_ok($$select pg_temp.p41_batch('sports','demoted')$$,'PT403',null,'a demoted actor cannot create an audited batch');
set local role authenticated;
select throws_ok($$delete from championship_private.award_ledger$$,'42501',null,'demoted administrator has no history access');
reset role;
select is((select count(*) from public.colleges where is_demo),8::bigint,'eight seeded demo colleges remain intact');
select ok(not has_function_privilege('authenticated','public.award_points(uuid,uuid,uuid,uuid,integer,text,text,uuid,jsonb)','execute'),
  'personal points browser authorization remains unchanged');

select * from finish();
rollback;
