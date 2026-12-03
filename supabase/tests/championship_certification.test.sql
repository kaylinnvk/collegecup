begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

insert into auth.users(id,email,email_confirmed_at) values
  (md5('p44-admin')::uuid,'phase44-admin@example.test',now()),(md5('p44-student')::uuid,'phase44-student@example.test',now());
update public.profiles set role='administrator' where id=md5('p44-admin')::uuid;
select set_config('request.jwt.claim.sub',md5('p44-admin')::uuid::text,true);
insert into public.seasons(id,name,starts_at,ends_at,is_demo) values
  (md5('p44-season')::uuid,'Synthetic Phase 4.4',now(),now()+interval '365 days',true),
  (md5('p44-official')::uuid,'Synthetic unauthorized official boundary',now(),now()+interval '365 days',false);

insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('p44-edition')::uuid,md5('p44-season')::uuid,id,'p44-test','Synthetic phase 4.4','模拟测试','published',now(),true
from public.competition_series where slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('p44-division-'||k)::uuid,md5('p44-edition')::uuid,s.id,'p44-'||k
from (values ('basket','demo-basketball'),('basket-b','demo-basketball'),('bad','demo-badminton')) f(k,slug)
join public.sports s on s.slug=f.slug;
insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select sport_id,division_key,1,'integer_pair','Synthetic',0,9,true,false,true,'Synthetic pgTAP score rules',true
from public.competition_sports where competition_id=md5('p44-edition')::uuid;
insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('p44-match-'||k)::uuid,slot.competition_id,slot.id,'p44-'||k,home.id,away.id,now(),'completed','published',now(),true
from (values ('basket','shaw','muse'),('basket-b','harmonia','ling'),('bad','ling','harmonia')) f(k,h,a)
join public.competition_sports slot on slot.id=md5('p44-division-'||k)::uuid
join public.colleges home on home.slug=h join public.colleges away on away.slug=a;
set local role authenticated;
select public.save_match_score(gen_random_uuid(),jsonb_build_object('matchId',md5('p44-match-'||k)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',0,'kind','draft','homeScore',4,'awayScore',2)) from (values('basket'),('basket-b'),('bad')) f(k);
select public.publish_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p44-match-'||k)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1)) from (values('basket'),('basket-b'),('bad')) f(k);
reset role;

create temporary table p44_config(k text primary key,domain text,comp text,division text,basis_match text,contributes boolean,points numeric[]);
insert into p44_config values
  ('basket','sports','sport-edition','basket','basket',true,array[100,80]),
  ('basket-b','sports','sport-edition','basket-b','basket-b',true,array[10]),
  ('bad','sports','sport-edition','bad','bad',true,array[50]),
  ('wide','sports','sport-edition',null,'bad',true,array[20]),
  ('academic-on','academic','academic-on',null,null,true,array[51.000001,49.000001,0,0,0]),
  ('academic-off','academic','academic-off',null,null,false,array[200]),
  ('incomplete','academic','incomplete',null,null,false,array[0]),
  ('cancelled','academic','cancelled',null,null,true,array[0]),
  ('unexpected','academic','unexpected',null,null,true,array[33]);
insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
select md5('p44-rule-'||k)::uuid,md5('p44-season')::uuid,domain,'p44-'||k,1,least(2,cardinality(points)),contributes from p44_config;
insert into championship_private.placement_values select md5('p44-rule-'||pc.k)::uuid,u.slot,u.amount
from p44_config pc cross join lateral unnest(pc.points) with ordinality u(amount,slot);
update championship_private.rule_releases set status='approved',approval_ref='Synthetic award test',approved_by=auth.uid()
where season_id=md5('p44-season')::uuid and rule_key<>'p44-incomplete';
update championship_private.rule_releases set status='active' where season_id=md5('p44-season')::uuid and status='approved';
insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,academic_key,academic_title,eligibility,outcome_status)
select distinct md5('p44-comp-'||comp)::uuid,md5('p44-season')::uuid,domain,
  case when domain='sports' then md5('p44-edition')::uuid end,case when domain='academic' then 'p44-'||comp end,
  case when domain='academic' then 'Synthetic '||comp end,'eligible',case when comp='cancelled' then 'cancelled' else 'completed' end
from p44_config;
insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
select md5('p44-scope-'||k)::uuid,md5('p44-comp-'||comp)::uuid,md5('p44-season')::uuid,domain,
  md5('p44-rule-'||k)::uuid,md5('p44-division-'||division)::uuid,'p44-'||k from p44_config;
insert into championship_private.scope_publication_policy(scope_id,reviewer_policy,basis,required_match_ids)
select md5('p44-scope-'||k)::uuid,'demo_same_admin',case when domain='sports' then 'decisive_match' else 'academic' end,
  case when basis_match is null then '{}'::uuid[] else array[md5('p44-match-'||basis_match)::uuid] end from p44_config;
insert into championship_private.award_eligibility select s.id,c.id,'eligible' from championship_private.award_scopes s
cross join public.colleges c where s.season_id=md5('p44-season')::uuid and c.is_demo;
insert into championship_private.award_slots select s.id,s.rule_release_id,v.placement
from championship_private.award_scopes s join championship_private.placement_values v on v.rule_release_id=s.rule_release_id
where s.season_id=md5('p44-season')::uuid;

create function pg_temp.p44_selector(kind text, detail text default null) returns jsonb language sql as $$
  select jsonb_build_object('seasonId',md5('p44-season')::uuid,'kind',kind)||case kind
    when 'domain' then jsonb_build_object('domain',detail)
    when 'sport' then jsonb_build_object('sportId',(select id from public.sports where slug=detail))
    when 'competition' then jsonb_build_object('awardCompetitionId',md5('p44-comp-'||detail)::uuid)
    when 'division' then jsonb_build_object('editionId',md5('p44-edition')::uuid,'competitionSportId',md5('p44-division-'||detail)::uuid)
    else '{}'::jsonb end;
$$;
create function pg_temp.p44_plan(v integer,include_extra boolean) returns uuid language plpgsql as $$
declare pid uuid:=md5('p44-plan-'||v)::uuid;
begin
  insert into championship_private.certification_plans(id,season_id,version) values(pid,md5('p44-season')::uuid,v);
  insert into championship_private.certification_plan_targets select pid,j->>'key',selector from (
    select selector,championship_private.certification_selector(selector) j from (values
      (pg_temp.p44_selector('season')),(pg_temp.p44_selector('domain','academic')),
      (pg_temp.p44_selector('sport','demo-basketball')),(pg_temp.p44_selector('division','basket')),
      (pg_temp.p44_selector('competition','academic-off')),(pg_temp.p44_selector('competition','incomplete'))) f(selector)) q;
  insert into championship_private.certification_roster select pid,id,true,true from public.colleges
    where slug in ('shaw','muse','ling','harmonia','diligentia') and is_demo;
  insert into championship_private.certification_plan_slots
    select pid,t.scope_key,s.id,sl.placement,sl.placement<>5 from championship_private.certification_plan_targets t
    join championship_private.certification_scope_ids(championship_private.certification_selector(t.selector)) q(id) on true
    join championship_private.award_scopes s on s.id=q.id join championship_private.award_slots sl on sl.scope_id=s.id
    where t.plan_id=pid and (include_extra or s.category_key<>'p44-unexpected')
      and (s.category_key<>'p44-incomplete' or t.scope_key='competition:'||md5('p44-comp-incomplete')::uuid::text);
  return pid;
end $$;

create temporary table p44_saved(k text primary key,value jsonb);
grant select,insert,update on p44_saved to authenticated;
grant select on p44_config to authenticated;
create function pg_temp.p44_award(k text,place integer,slugs text[],revision integer default 2,replacement uuid default null) returns jsonb
language plpgsql as $$
declare c jsonb; d p44_config; payload jsonb;
begin
  select * into strict d from p44_config p where p.k=p44_award.k;
  payload:=jsonb_build_object('scopeId',md5('p44-scope-'||k)::uuid,'outcome',jsonb_build_object('placement',place,
    'collegeIds',(select jsonb_agg(id order by id) from public.colleges where slug=any(slugs)),'rationale','Synthetic placement',
    'evidence',case when d.domain='sports' then jsonb_build_array(jsonb_build_object('matchId',md5('p44-match-'||d.basis_match)::uuid,'revisionNo',revision))
      else jsonb_build_object('description','Synthetic reviewed outcome','sourceRef','Synthetic source') end));
  if replacement is not null then payload:=payload||jsonb_build_object('replacesGroupId',replacement); end if;
  c:=public.create_championship_award_draft(gen_random_uuid(),payload);
  c:=public.submit_championship_award_draft(gen_random_uuid(),jsonb_build_object('id',c->'id','expectedVersion',c->'version'));
  c:=public.review_championship_award_outcome(gen_random_uuid(),jsonb_build_object('id',c->'id','expectedVersion',c->'version',
    'decision','approve','reason','Synthetic reviewed outcome'));
  payload:=jsonb_build_object('id',c->'id','expectedVersion',c->'version');
  if replacement is not null then return public.replace_championship_award(gen_random_uuid(),payload||'{"expectedGroupVersion":1,"reason":"Synthetic change"}'); end if;
  return public.publish_championship_award(gen_random_uuid(),payload);
end $$;
create function pg_temp.p44_request(scope jsonb) returns jsonb language sql as $$
  select jsonb_build_object('scope',scope,'expectedPlanId',ready->'planId','expectedReviewToken',ready->'reviewToken')
  from public.read_championship_certification_readiness(scope) ready;
$$;
create function pg_temp.p44_row(scope jsonb, key text) returns jsonb language sql as $$
  select item from jsonb_array_elements(public.read_championship_standings(scope)->'rows') item where item#>>'{college,slug}'=key;
$$;
create function pg_temp.p44_disposition(k text,pos integer,state text,previous uuid default null,support text default null) returns jsonb
language sql as $$
  select public.record_championship_opportunity_disposition(gen_random_uuid(),jsonb_build_object('scopeId',md5('p44-scope-'||k)::uuid,
    'placement',pos,'state',state,'expectedDispositionId',previous,'reason','Synthetic disposition')
    ||case when support is null then '{}'::jsonb else jsonb_build_object('supportRef',support) end);
$$;

set local role anon;
select throws_ok($$select public.read_championship_certification(gen_random_uuid())$$,'42501',null,'guest historical RPC is closed');
reset role;
set local role service_role;
select throws_ok($$select * from championship_private.standings_certifications$$,'42501',null,'service role has no snapshot table access');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('p44-student')::uuid::text,true);
select is(public.read_championship_standings(pg_temp.p44_selector('season'))->>'status','unplanned','student can read an unplanned season');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'postedPoints',null,'unposted points remain unknown');
select throws_ok($$select public.read_championship_certification_readiness(pg_temp.p44_selector('season'))$$,'PT403',null,'readiness is administrator-only');
select throws_ok($$select public.certify_championship_standings(gen_random_uuid(),'{}')$$,'PT403',null,'student cannot certify');
select throws_ok($$select * from championship_private.certification_plans$$,'42501',null,'authenticated has no direct private reads');
select set_config('request.jwt.claim.sub',md5('p44-admin')::uuid::text,true);
select is(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'blockers','["noActivePlan"]'::jsonb,'missing plan blocks certification');
select throws_ok($$select public.read_championship_standings('{"kind":"season","seasonId":null}')$$,'PT422',null,'null season cannot broaden results');
reset role;
select pg_temp.p44_plan(1,false);
insert into championship_private.certification_plans(id,season_id,version) values(md5('p44-official-plan')::uuid,md5('p44-official')::uuid,1);
insert into championship_private.certification_plan_operators values(md5('p44-official-plan')::uuid,md5('p44-admin')::uuid,'managePlan');
set local role authenticated;
select throws_ok($$select public.approve_championship_certification_plan(gen_random_uuid(),
  jsonb_build_object('id',md5('p44-official-plan')::uuid,'reason','No official policy'))$$,'PT422',null,'official plan cannot approve without policy and authority configuration');
select throws_ok($$select public.activate_championship_certification_plan(gen_random_uuid(),
  jsonb_build_object('id',md5('p44-plan-1')::uuid,'expectedActivePlanId',null,'reason','Synthetic plan'))$$,'PT409',null,'activation requires separate approval');
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-1')::uuid,'reason','Synthetic plan approved'));
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-1')::uuid,'expectedActivePlanId',null,'reason','Synthetic activation'));
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'blockers' ? 'pendingOpportunities','required slots block readiness');
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('competition','incomplete'))->'blockers'
  ? 'scoringPolicyIncomplete','an unapproved pinned scoring schedule blocks its certification');
select throws_ok($$select pg_temp.p44_disposition('cancelled',1,'cancelled')$$,'PT422',null,'cancellation requires a supporting reference');
select pg_temp.p44_disposition('cancelled',1,'cancelled',null,'Synthetic cancellation record');
insert into p44_saved values('closure',pg_temp.p44_disposition('academic-on',4,'noAward'));
select throws_ok($$select pg_temp.p44_award('academic-on',4,array['muse'])$$,'PT409',null,'Phase 4.2 cannot publish over a closure');
insert into p44_saved values('reopen',pg_temp.p44_disposition('academic-on',4,'reopened',(select (value->>'id')::uuid from p44_saved where k='closure')));
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'unresolvedOpportunities'
  @> '[{"placement":4,"state":"reopened"}]','reopening is explicit and makes the opportunity unresolved');
insert into p44_saved values('reopened-credit',pg_temp.p44_award('academic-on',4,array['muse']));
select public.reverse_championship_award(gen_random_uuid(),jsonb_build_object('groupId',
  (select value->'groupId' from p44_saved where k='reopened-credit'),'expectedGroupVersion',1,'reason','Synthetic reversal of reopened slot'));
select pg_temp.p44_disposition('academic-on',4,'noAward',(select (value->>'id')::uuid from p44_saved where k='reopen'));

insert into p44_saved values ('basket',pg_temp.p44_award('basket',1,array['shaw','muse'])),
  ('academic',pg_temp.p44_award('academic-on',1,array['shaw','muse']));
select pg_temp.p44_award('basket-b',1,array['harmonia']);
select pg_temp.p44_award('bad',1,array['ling']);
select pg_temp.p44_award('wide',1,array['harmonia']);
select pg_temp.p44_award('academic-on',3,array['diligentia']);
select pg_temp.p44_award('academic-off',1,array['shaw']);
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'postedPoints','140.000001','overall includes opted-in academic points once');
select is(pg_temp.p44_row(pg_temp.p44_selector('domain','academic'),'shaw')->>'postedPoints','250.000001','academic standings include opt-out awards');
select is(pg_temp.p44_row(pg_temp.p44_selector('sport','demo-basketball'),'harmonia')->>'postedPoints','10.000000','sport includes its divisions and excludes edition-wide credits');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'harmonia')->>'postedPoints','30.000000','edition-wide points follow the pinned overall policy');
select is(pg_temp.p44_row(pg_temp.p44_selector('division','basket'),'harmonia')->>'postedPoints',null,'other division does not leak into this division');
select is(pg_temp.p44_row(pg_temp.p44_selector('competition','academic-off'),'shaw')->>'postedPoints','200.000000','private competition scope is independent');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'diligentia')->>'pointsState','explicitZero','explicit zero remains distinct');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'rank',null,'posted totals have no uncertified rank');
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->>'canCertify')::boolean,
  'tie satisfies both positions and an optional unoccupied slot does not block');
insert into p44_saved values ('request',pg_temp.p44_request(pg_temp.p44_selector('season')));
insert into p44_saved values ('first',public.certify_championship_standings(md5('p44-first')::uuid,(select value from p44_saved where k='request')));
select is(public.certify_championship_standings(md5('p44-first')::uuid,(select value from p44_saved where k='request')),
  (select value from p44_saved where k='first'),'exact retry returns immutable release');
select throws_ok($$select public.certify_championship_standings(gen_random_uuid(),pg_temp.p44_request(pg_temp.p44_selector('season')))$$,
  'PT409',null,'same unchanged basis cannot create a second release');
select is((select jsonb_array_length(value->'championCollegeIds') from p44_saved where k='first'),2,'exact tied first place has two champions');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'ling')->>'rank','2','next dense rank after shared first place is two');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'harmonia')->>'rank','3','dense rank increments once per distinct amount');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'rank','1','display tie ordering does not change rank');
select ok(not ((select value from p44_saved where k='first') ?| array['basis','auditId','publishedBy']),'safe DTO omits private proof and actor fields');

insert into p44_saved values('disqualification',public.record_championship_certification_eligibility(gen_random_uuid(),
  jsonb_build_object('scope',pg_temp.p44_selector('season'),'collegeId',(select id from public.colleges where slug='shaw'),
    'participationEligible',true,'rankingEligible',false,'expectedDecisionId',null,'reason','Synthetic ranking exclusion')));
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'postedPoints','140.000001','ranking exclusion preserves posted amount');
select ok(public.read_championship_standings(pg_temp.p44_selector('season'))->>'staleCertificationId' is not null,'eligibility change makes current certification stale');
insert into p44_saved values ('second',public.certify_championship_standings(gen_random_uuid(),pg_temp.p44_request(pg_temp.p44_selector('season'))));
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'rank',null,'excluded college has no certified rank');
select is((select jsonb_array_length(value->'championCollegeIds') from p44_saved where k='second'),1,'excluded college has no title');
select is((select value#>>'{certification,previousCertificationId}' from p44_saved where k='second'),
  (select value#>>'{certification,id}' from p44_saved where k='first'),'a new release links predecessor');
select is(public.read_championship_certification((select (value#>>'{certification,id}')::uuid from p44_saved where k='first')),
  (select value from p44_saved where k='first'),'historical ranks and champions remain exact');
insert into p44_saved values('page',public.list_championship_certifications(jsonb_build_object('scope',pg_temp.p44_selector('season'),'limit',1)));
select is(jsonb_array_length(public.list_championship_certifications(jsonb_build_object('scope',pg_temp.p44_selector('season'),'limit',1,
  'cursor',(select value->'nextCursor' from p44_saved where k='page')))->'items'),1,'keyset returns the older immutable release');

select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('p44-match-basket')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',2,'homeScore',2,'awayScore',4,'reason','Synthetic correction'));
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'blockers' ? 'outstandingReconciliation',
  'sports correction blocks overall certification');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'muse')->>'postedPoints','140.000001','reconciliation leaves points posted');
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->>'canCertify')::boolean,
  'unrelated academic readiness is isolated');
select pg_temp.p44_award('basket',1,array['muse','shaw'],3,(select (value->>'groupId')::uuid from p44_saved where k='basket'));
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->>'canCertify')::boolean,
  'replacement resolves active group and preserves classified signed history');
select public.reverse_championship_award(gen_random_uuid(),jsonb_build_object('groupId',(select value->'groupId' from p44_saved where k='academic'),
  'expectedGroupVersion',1,'reason','Synthetic reversal'));
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'blockers' ? 'pendingOpportunities',
  'reversed required positions are unresolved');
select is(pg_temp.p44_row(pg_temp.p44_selector('domain','academic'),'muse')->>'pointsState','netZero','reversed credit remains distinct from an explicit zero');
select pg_temp.p44_award('academic-on',1,array['shaw','muse']);
select pg_temp.p44_award('unexpected',1,array['ling']);
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'ling')->>'postedPoints','83.000000','unexpected credit remains in posted totals');
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->'blockers' ? 'unclassifiedPostings',
  'unexpected posting blocks certification');
reset role;

select pg_temp.p44_plan(2,true);
set local role authenticated;
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-2')::uuid,'reason','Synthetic successor approved'));
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-2')::uuid,
  'expectedActivePlanId',md5('p44-plan-1')::uuid,'reason','Synthetic successor activated'));
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('season'))->>'canCertify')::boolean,
  'successor plan classifies previously unexpected entries');
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'rankingEligible','false',
  'successor plan does not silently reinstate a disqualified college');
select public.record_championship_certification_eligibility(gen_random_uuid(),jsonb_build_object('scope',pg_temp.p44_selector('season'),
  'collegeId',(select id from public.colleges where slug='shaw'),'participationEligible',true,'rankingEligible',true,
  'expectedDecisionId',(select value->'id' from p44_saved where k='disqualification'),'reason','Synthetic reinstatement'));
select is(pg_temp.p44_row(pg_temp.p44_selector('season'),'shaw')->>'rankingEligible','true','audited reinstatement restores rank eligibility');
reset role;
create function pg_temp.p44_fail() returns trigger language plpgsql as $$
begin if current_setting('p44.fail_pointer',true)='yes' then raise sqlstate 'PT422'; end if; return new; end $$;
create trigger p44_fail_pointer before insert or update on championship_private.current_standings_certifications
  for each row execute function pg_temp.p44_fail();
select set_config('p44.fail_pointer','yes',true);
set local role authenticated;
select throws_ok($$select public.certify_championship_standings(md5('p44-failure')::uuid,pg_temp.p44_request(pg_temp.p44_selector('season')))$$,
  'PT422',null,'forced pointer failure rolls back publishing after snapshot insert');
reset role;
select is((select count(*) from championship_private.standings_certifications where season_id=md5('p44-season')::uuid),2::bigint,'no partial history writes');
select ok(not exists(select 1 from public.admin_audit_log where request_id=md5('p44-failure')::uuid),'no partial receipt');
select is((select certification_id::text from championship_private.current_standings_certifications where season_id=md5('p44-season')::uuid),
  (select value#>>'{certification,id}' from p44_saved where k='second'),'prior current pointer survives failed certification');
select ok((select bool_and(jsonb_array_length(basis->'ledgerEntries')>0 and jsonb_array_length(basis->'batches')>0)
  from championship_private.standings_certifications where season_id=md5('p44-season')::uuid),'private proof preserves exact batch and ledger membership');
select throws_ok($$update championship_private.standings_certifications set snapshot='{}' where season_id=md5('p44-season')::uuid$$,
  'PT409',null,'historical snapshot cannot be edited');
select throws_ok($$delete from championship_private.standings_certifications where season_id=md5('p44-season')::uuid$$,
  'PT409',null,'historical snapshot cannot be deleted');
select throws_ok($$update championship_private.certification_roster set ranking_eligible=false where plan_id=md5('p44-plan-2')::uuid$$,
  'PT409',null,'activated roster inputs cannot be edited');
update public.profiles set role='student' where id=md5('p44-admin')::uuid;
set local role authenticated;
select throws_ok($$select public.certify_championship_standings(md5('p44-first')::uuid,(select value from p44_saved where k='request'))$$,
  'PT403',null,'demotion blocks replay of private publication receipts');
reset role;
update public.profiles set role='administrator' where id=md5('p44-admin')::uuid;
select set_config('p44.fail_pointer','no',true);

create function pg_temp.p44_supersede_academic(group_id uuid, pos integer, slugs text[]) returns jsonb
language plpgsql as $$
declare candidate jsonb;
begin
  candidate:=public.create_championship_academic_evidence_draft(gen_random_uuid(),
    jsonb_build_object('groupId',group_id,'outcome',jsonb_build_object('placement',pos,'collegeIds',
      (select jsonb_agg(id order by id) from public.colleges where slug=any(slugs)),
      'rationale','Synthetic successor','evidence',jsonb_build_object('description','Synthetic reviewed outcome',
        'sourceRef','Synthetic updated source'))));
  return public.approve_championship_academic_evidence_version(gen_random_uuid(),
    jsonb_build_object('id',candidate->'id','reason','Synthetic evidence supersession'));
end $$;

set local role authenticated;
insert into p44_saved values('optional-award',pg_temp.p44_award('academic-on',5,array['diligentia']));
select pg_temp.p44_supersede_academic((select (value->>'groupId')::uuid from p44_saved where k='optional-award'),5,array['diligentia']);
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->>'canCertify')::boolean,
  'optional-only stale award leaves all required opportunities ready');
select is(public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->'outstandingGroupIds',
  '[]'::jsonb,'optional stale group is absent from the blockers');
select is(pg_temp.p44_row(pg_temp.p44_selector('domain','academic'),'diligentia')->>'postedPoints','0.000000',
  'optional award credit remains posted while evidence is outstanding');
select is(public.certify_championship_standings(gen_random_uuid(),
  pg_temp.p44_request(pg_temp.p44_selector('domain','academic')))->>'status',
  'certified','an optional-only outstanding review still permits publication');
select public.reverse_championship_award(gen_random_uuid(),jsonb_build_object('groupId',(select value->'groupId'
  from p44_saved where k='optional-award'),'expectedGroupVersion',1,'reason','Synthetic optional reversal'));
select pg_temp.p44_disposition('academic-on',4,'reopened',(
  select (item->>'dispositionId')::uuid from jsonb_array_elements(
    public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->'opportunities') item
  where item->>'scopeId'=md5('p44-scope-academic-on')::uuid::text and item->>'placement'='4'));
insert into p44_saved values('mixed-tie',pg_temp.p44_award('academic-on',4,array['shaw','muse']));
select pg_temp.p44_supersede_academic((select (value->>'groupId')::uuid from p44_saved where k='mixed-tie'),4,array['shaw','muse']);
select is(public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->'outstandingGroupIds',
  (select jsonb_build_array(value->'groupId') from p44_saved where k='mixed-tie'),
  'a stale tied group occupying both required and optional positions blocks certification');
select throws_ok($$select public.certify_championship_standings(gen_random_uuid(),
  pg_temp.p44_request(pg_temp.p44_selector('domain','academic')))$$,
  'PT409',null,'publication rejects an outstanding tie spanning a required position');
select pg_temp.p44_award('academic-on',4,array['shaw','muse'],2,(select (value->>'groupId')::uuid from p44_saved where k='mixed-tie'));
select ok((public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->>'canCertify')::boolean,
  'replacement restores readiness for the occupied required position');
insert into p44_saved values('required-only',pg_temp.p44_award('academic-off',1,array['muse'],2,(
  select (item->>'groupId')::uuid from jsonb_array_elements(
    public.read_championship_certification_readiness(pg_temp.p44_selector('competition','academic-off'))->'opportunities') item)));
select pg_temp.p44_supersede_academic((select (value->>'groupId')::uuid from p44_saved where k='required-only'),1,array['muse']);
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->'blockers'
  ? 'outstandingReconciliation','a stale required-only award still blocks certification');
select public.reverse_championship_award(gen_random_uuid(),jsonb_build_object('groupId',(select value->'groupId'
  from p44_saved where k='required-only'),'expectedGroupVersion',1,'reason','Synthetic required reversal'));
select is(public.read_championship_certification_readiness(pg_temp.p44_selector('domain','academic'))->'blockers',
  '["pendingOpportunities"]'::jsonb,'reversal clears reconciliation and leaves the required placement pending');
reset role;

select pg_temp.p44_plan(3,true), pg_temp.p44_plan(4,true), pg_temp.p44_plan(5,true), pg_temp.p44_plan(6,true);
set local role authenticated;
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-3')::uuid,'reason','Synthetic v3'));
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-3')::uuid,
  'expectedActivePlanId',md5('p44-plan-2')::uuid,'reason','Synthetic v3'));
select throws_ok($$select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object(
  'id',md5('p44-plan-2')::uuid,'expectedActivePlanId',md5('p44-plan-3')::uuid,'reason','Synthetic retired replay'))$$,
  'PT409',null,'an activated and retired v2 cannot be reactivated after v3');
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-4')::uuid,'reason','Copy v2'));
select is(public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-4')::uuid,
  'expectedActivePlanId',md5('p44-plan-3')::uuid,'reason','Synthetic restored v2 configuration'))->>'version',
  '4','older configuration can be activated as a higher successor version');
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-5')::uuid,'reason','Synthetic unused v5'));
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-6')::uuid,'reason','Synthetic v6'));
select throws_ok($$select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object(
  'id',md5('p44-plan-6')::uuid,'expectedActivePlanId',md5('p44-plan-2')::uuid,'reason','Synthetic stale expectation'))$$,
  'PT409',null,'a newer plan cannot activate with a stale expected plan id');
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-6')::uuid,
  'expectedActivePlanId',md5('p44-plan-4')::uuid,'reason','Synthetic v6'));
select throws_ok($$select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object(
  'id',md5('p44-plan-5')::uuid,'expectedActivePlanId',md5('p44-plan-6')::uuid,'reason','Synthetic retrograde activation'))$$,
  'PT409',null,'even a never-activated approved version cannot replace a higher version');
reset role;

insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,is_demo)
select md5('p44-drift-edition')::uuid,md5('p44-season')::uuid,id,'p44-drift','Synthetic attribution','模拟测试','draft',true
from public.competition_series where slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('p44-drift-slot')::uuid,md5('p44-drift-edition')::uuid,id,'p44-drift' from public.sports where slug='demo-volleyball';
insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,eligibility,outcome_status)
values(md5('p44-drift-comp')::uuid,md5('p44-season')::uuid,'sports',md5('p44-drift-edition')::uuid,'eligible','completed');
insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
values(md5('p44-scope-drift')::uuid,md5('p44-drift-comp')::uuid,md5('p44-season')::uuid,'sports',
  md5('p44-rule-basket')::uuid,md5('p44-drift-slot')::uuid,'p44-drift');
insert into championship_private.award_slots values(md5('p44-scope-drift')::uuid,md5('p44-rule-basket')::uuid,1);
create function pg_temp.p44_sport_plan(v integer, slug text) returns uuid language plpgsql as $$
declare pid uuid:=md5('p44-plan-'||v)::uuid; sport_selector jsonb:=pg_temp.p44_selector('sport',slug);
begin
  insert into championship_private.certification_plans(id,season_id,version) values(pid,md5('p44-season')::uuid,v);
  insert into championship_private.certification_roster select pid,id,true,true from public.colleges where is_demo;
  insert into championship_private.certification_plan_targets
    select pid,j->>'key',sport_selector from championship_private.certification_selector(sport_selector) j;
  insert into championship_private.certification_plan_slots select pid,t.scope_key,s.id,sl.placement,true
    from championship_private.certification_plan_targets t
    join championship_private.certification_scope_ids(championship_private.certification_selector(sport_selector)) s(id) on true
    join championship_private.award_slots sl on sl.scope_id=s.id where t.plan_id=pid;
  return pid;
end $$;
select pg_temp.p44_sport_plan(7,'demo-volleyball');
set local role authenticated;
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-7')::uuid,'reason','Synthetic volleyball'));
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-7')::uuid,
  'expectedActivePlanId',md5('p44-plan-6')::uuid,'reason','Synthetic volleyball'));
select public.update_competition(gen_random_uuid(),jsonb_build_object('id',md5('p44-drift-edition')::uuid,'expectedVersion',1,
  'startsAt',to_char(now()+interval '1 day','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'endsAt',to_char(now()+interval '2 days','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'title',jsonb_build_object('en','Synthetic attribution','zh','模拟测试'),
  'description',jsonb_build_object('en','','zh',''),'sportSlots',jsonb_build_array(jsonb_build_object(
    'id',md5('p44-drift-slot')::uuid,'sportId',(select id from public.sports where slug='demo-badminton'),'divisionKey','p44-drift'))));
select public.publish_competition(gen_random_uuid(),jsonb_build_object('id',md5('p44-drift-edition')::uuid,'expectedVersion',2));
select pg_temp.p44_disposition('drift',1,'noAward');
select is(public.read_championship_certification_readiness(pg_temp.p44_selector('sport','demo-volleyball'))->'blockers',
  '["sportAttributionChanged"]'::jsonb,'a resolved opportunity reassigned to another sport blocks the approved target');
select ok(public.read_championship_certification_readiness(pg_temp.p44_selector('sport','demo-volleyball'))->'sportAttributionMismatches'
  @> jsonb_build_array(jsonb_build_object('scopeId',md5('p44-scope-drift')::uuid,'placement',1,
    'approvedSport',jsonb_build_object('sportId',(select id from public.sports where slug='demo-volleyball')),
    'currentSport',jsonb_build_object('sportId',(select id from public.sports where slug='demo-badminton')))),
  'readiness identifies the opportunity and its approved and current sport IDs');
select throws_ok($$select public.certify_championship_standings(gen_random_uuid(),
  pg_temp.p44_request(pg_temp.p44_selector('sport','demo-volleyball')))$$,'PT409',null,'publication also rejects the mismatch with a fresh token');
reset role;
select pg_temp.p44_sport_plan(8,'demo-badminton');
set local role authenticated;
select public.approve_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-8')::uuid,'reason','Synthetic successor badminton'));
select public.activate_championship_certification_plan(gen_random_uuid(),jsonb_build_object('id',md5('p44-plan-8')::uuid,
  'expectedActivePlanId',md5('p44-plan-7')::uuid,'reason','Synthetic successor badminton'));
select is(public.certify_championship_standings(gen_random_uuid(),pg_temp.p44_request(pg_temp.p44_selector('sport','demo-badminton')))->>'status',
  'certified','successor can certify the reassigned opportunity in the correct sport');
reset role;
select is((select sport_id from championship_private.certification_plan_sports where plan_id=md5('p44-plan-7')::uuid
  and scope_id=md5('p44-scope-drift')::uuid),(select id from public.sports where slug='demo-volleyball'),
  'the retired plan still preserves the original sport');
select throws_ok($$delete from championship_private.certification_plan_sports where plan_id=md5('p44-plan-7')::uuid$$,
  'PT409',null,'approved sport pins are immutable');
set local role authenticated;
select throws_ok($$select * from championship_private.certification_plan_sports$$,'42501',null,'sport pins are private');
reset role;
select ok(not exists(select 1 from (values ('anon'),('authenticated'),('service_role')) api(role)
  where has_table_privilege(role,'championship_private.certification_plan_sports','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    or has_any_column_privilege(role,'championship_private.certification_plan_sports','SELECT,INSERT,UPDATE,REFERENCES')
    or has_function_privilege(role,'championship_private.certification_sport_attribution(uuid,text)','EXECUTE')),
  'no API role inherits direct sport attribution access');
select ok((select relrowsecurity from pg_class where oid='championship_private.certification_plan_sports'::regclass),
  'sport attribution has row level security enabled');
select * from finish();
rollback;
