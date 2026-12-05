begin;

-- A scope has the same attribution in every opportunity and target of a plan.
-- Leave pre-migration pins absent: the mutable catalog cannot establish what was approved.
create table championship_private.certification_plan_sports (
  plan_id uuid not null references championship_private.certification_plans on delete restrict,
  scope_id uuid not null references championship_private.award_scopes on delete restrict,
  competition_sport_id uuid,
  sport_id uuid,
  division_key text,
  primary key (plan_id,scope_id),
  check ((competition_sport_id is null)=(sport_id is null)
    and (sport_id is null)=(division_key is null))
);

alter table championship_private.certification_plan_sports enable row level security;
revoke all on championship_private.certification_plan_sports from public, anon, authenticated, service_role;

create trigger certification_plan_sports_draft_insert before insert on championship_private.certification_plan_sports
  for each row execute function championship_private.guard_certification_plan_input();
create trigger certification_plan_sports_immutable before update or delete on championship_private.certification_plan_sports
  for each row execute function championship_private.reject_history_edit();
create trigger certification_plan_sports_no_truncate before truncate on championship_private.certification_plan_sports
  for each statement execute function championship_private.reject_history_edit();

create function championship_private.certification_sport_attribution(pid uuid, target_key text default null)
returns table (scope_id uuid, placement smallint, approved jsonb, current_attribution jsonb, mismatch boolean)
language sql stable set search_path = '' as $$
  select distinct ps.scope_id,ps.placement,
    case when pin.plan_id is not null then jsonb_build_object('competitionSportId',pin.competition_sport_id,
      'sportId',pin.sport_id,'divisionKey',pin.division_key) end,
    jsonb_build_object('competitionSportId',s.competition_sport_id,'sportId',slot.sport_id,'divisionKey',slot.division_key),
    pin.plan_id is null or (pin.competition_sport_id,pin.sport_id,pin.division_key)
      is distinct from (s.competition_sport_id,slot.sport_id,slot.division_key::text)
  from championship_private.certification_plan_slots ps
  join championship_private.award_scopes s on s.id=ps.scope_id and s.domain='sports'
  left join championship_private.certification_plan_sports pin on (pin.plan_id,pin.scope_id)=(ps.plan_id,ps.scope_id)
  left join public.competition_sports slot on slot.id=s.competition_sport_id
  where ps.plan_id=pid and (target_key is null or ps.scope_key=target_key);
$$;
revoke all on function championship_private.certification_sport_attribution(uuid,text) from public, anon, authenticated, service_role;

create or replace function championship_private.lock_certification_inputs(sy uuid) returns void
language plpgsql set search_path = '' as $$
declare fixture_ids uuid[];
begin
  -- Freeze scope membership, including operator-created scopes that might post unclassified credits.
  -- SHARE is compatible with the ROW SHARE table lock used by existing FOR UPDATE award paths.
  lock table championship_private.award_scopes in share mode;
  perform 1 from public.competitions e where e.id in (select c.sports_edition_id from championship_private.award_competitions c
    join championship_private.award_scopes s on s.competition_id=c.id where s.season_id=sy) order by e.id for update;
  -- Match existing edition-first writers and hold the attribution rows through publication.
  perform 1 from public.competition_sports slot where slot.id in (
    select s.competition_sport_id from championship_private.award_scopes s where s.season_id=sy)
    order by slot.id for share;
  perform 1 from championship_private.award_competitions c where c.season_id=sy and exists
    (select 1 from championship_private.award_scopes s where s.competition_id=c.id) order by c.id for share;
  perform 1 from championship_private.award_scopes s where s.season_id=sy order by s.id for update;
  perform 1 from public.seasons y where y.id=sy for share;
  perform 1 from championship_private.scope_publication_policy p where exists
    (select 1 from championship_private.award_scopes s where s.id=p.scope_id and s.season_id=sy) order by p.scope_id for share;
  perform 1 from championship_private.rule_releases r where r.season_id=sy and exists
    (select 1 from championship_private.award_scopes s where s.rule_release_id=r.id) order by r.id for share;
  perform 1 from championship_private.award_eligibility el where exists
    (select 1 from championship_private.award_scopes s where s.id=el.scope_id and s.season_id=sy) order by el.scope_id,el.college_id for share;
  select array_agg(m.id order by m.id) into fixture_ids from public.matches m where exists (
    select 1 from championship_private.award_scopes s join championship_private.award_competitions c on c.id=s.competition_id
    where s.season_id=sy and c.sports_edition_id=m.competition_id and (
      exists(select 1 from championship_private.scope_publication_policy p where p.scope_id=s.id and m.id=any(p.required_match_ids))
      or exists(select 1 from championship_private.outcome_groups g join championship_private.match_evidence ev on ev.group_id=g.id
        where g.scope_id=s.id and ev.match_id=m.id)));
  perform 1 from public.matches m where m.id=any(fixture_ids) order by m.id for update;
  perform 1 from public.match_results h where h.match_id=any(fixture_ids) order by h.match_id for update;
end $$;

create or replace function championship_private.certification_state(selector jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with args as (
    select (selector->>'seasonId')::uuid season_id, selector->>'key' scope_key, selector->>'kind' scope_kind,
      (selector->>'awardCompetitionId')::uuid competition_id, (selector->>'sportId')::uuid sport_id, selector->>'domain' domain
  ), config as (
    select a.*, y.is_demo, plan.id plan_id, plan.version plan_version, plan.ranking_policy,plan.title_policy, plan.policy_refs,
      pt.scope_key target_key, prev.id previous_id,prev.basis_hash previous_hash,prev.snapshot previous_snapshot,
      coalesce(championship_private.certification_missing_policies(plan.id),'{}') missing_policy_refs
    from args a join public.seasons y on y.id=a.season_id
    left join championship_private.certification_plans plan on plan.season_id=a.season_id and plan.status='active'
    left join championship_private.certification_plan_targets pt on (pt.plan_id,pt.scope_key)=(plan.id,a.scope_key)
    left join championship_private.current_standings_certifications ptr on (ptr.season_id,ptr.scope_key)=(a.season_id,a.scope_key)
    left join championship_private.standings_certifications prev on prev.id=ptr.certification_id
  ), score_scopes as materialized (
    select championship_private.certification_scope_ids(selector) id
  ), opportunities as materialized (
    select ps.scope_id,ps.placement,ps.required,p.group_id,d.id disposition_id, s.rule_release_id, r.status rule_status,
      a.approved approved_sport, a.current_attribution current_sport, coalesce(a.mismatch,false) sport_mismatch,
      case when p.group_id is not null then 'awarded'
        when d.state='noAward' and c.outcome_status='completed' then 'noAward'
        when d.state='cancelled' and c.outcome_status='cancelled' then 'cancelled'
        when d.state='reopened' then 'reopened' else 'pending' end state
    from config cfg join championship_private.certification_plan_slots ps on (ps.plan_id,ps.scope_key)=(cfg.plan_id,cfg.target_key)
    join championship_private.award_scopes s on s.id=ps.scope_id
    join championship_private.award_competitions c on c.id=s.competition_id join championship_private.rule_releases r on r.id=s.rule_release_id
    left join lateral championship_private.certification_sport_attribution(cfg.plan_id,cfg.target_key) a
      on (a.scope_id,a.placement)=(ps.scope_id,ps.placement)
    left join championship_private.occupied_positions p on (p.scope_id,p.placement)=(ps.scope_id,ps.placement) and p.released_batch_id is null
    left join lateral (select x.id,x.state from championship_private.certification_dispositions x where (x.scope_id,x.placement)=(ps.scope_id,ps.placement)
      order by x.ordinal desc limit 1) d on true
  ), postings as materialized (
    select l.*,b.published_at, exists(select 1 from championship_private.certification_roster rr
      where (rr.plan_id,rr.college_id)=(cfg.plan_id,l.college_id)) on_roster,
      not exists (select 1 from championship_private.occupied_positions p where p.group_id=l.group_id
        and not exists (select 1 from opportunities o where (o.scope_id,o.placement)=(l.scope_id,p.placement))) classified
    from score_scopes s join championship_private.award_ledger l on l.scope_id=s.id
    join championship_private.publication_batches b on b.id=l.batch_id cross join config cfg
  ), totals as (
    select college_id,sum(points) total,bool_or(points<>0) has_nonzero from postings group by college_id
  ), college_rows as (
    select c.id,c.slug,c.name_en,c.name_zh,t.total,t.has_nonzero,rr.college_id is not null on_roster,decision.id eligibility_id,
      coalesce(decision.participation_eligible,rr.participation_eligible) participation,
      coalesce(decision.ranking_eligible,rr.ranking_eligible) ranking
    from config cfg cross join public.colleges c left join totals t on t.college_id=c.id
    left join championship_private.certification_roster rr on (rr.plan_id,rr.college_id)=(cfg.plan_id,c.id)
    left join lateral (select d.* from championship_private.certification_eligibility_decisions d
      where rr.college_id is not null and (d.season_id,d.scope_key,d.college_id)=(cfg.season_id,cfg.scope_key,c.id)
      order by d.ordinal desc limit 1) decision on true
    where c.is_demo=cfg.is_demo or t.college_id is not null
  ), ranked as (
    select c.id,dense_rank() over(order by coalesce(c.total,0::numeric) desc) rank from college_rows c where c.ranking
  ), review_gate as materialized (
    select cfg.season_id,championship_private.has_outstanding_award_reconciliation(cfg.season_id,
      case when cfg.scope_kind='competition' then cfg.competition_id end,
      case when cfg.scope_kind='sport' then cfg.sport_id end,
      case when cfg.scope_kind='domain' then cfg.domain end) outstanding
    from config cfg
  ), review_rows as materialized (
    select r.group_id,r.review_status,r.review_token,r.record,
      exists(select 1 from opportunities o where o.required and o.group_id=r.group_id) required_scope
    from config cfg cross join lateral championship_private.award_review_rows(p_season=>cfg.season_id,
      p_competition=>case when cfg.scope_kind='competition' then cfg.competition_id end,
      p_sport=>case when cfg.scope_kind='sport' then cfg.sport_id end,
      p_domain=>case when cfg.scope_kind='domain' then cfg.domain end) r
    where exists(select 1 from opportunities o where o.required and o.group_id=r.group_id)
      or exists(select 1 from postings l where l.group_id=r.group_id)
  ), summaries as (
    select cfg.*,
      (select count(*) from opportunities where required) required_count,
      (select count(*) from opportunities where required and state in ('awarded','noAward','cancelled')) resolved_count,
      (select max(published_at) from postings) updated_at,
      (select count(*) from postings where not classified or not on_roster) unclassified_count,
      (select count(*) from review_rows where required_scope and review_status='outstanding' and (select outstanding from review_gate)) review_count,
      exists(select 1 from opportunities o join postings l on l.group_id=o.group_id
        where o.state='awarded' and l.kind='credit') title_has_award,
      jsonb_build_object('scope',selector-'key','planId',cfg.plan_id,'planVersion',cfg.plan_version,
        'rankingPolicy',cfg.ranking_policy,'titlePolicy',cfg.title_policy,'policyRefs',cfg.policy_refs,
        'opportunities',coalesce((select jsonb_agg(jsonb_build_object('scopeId',scope_id,'placement',placement,'required',required,
           'state',state,'groupId',group_id,'dispositionId',disposition_id,'ruleReleaseId',rule_release_id)
           || case when current_sport is not null then jsonb_build_object('approvedSport',approved_sport,'currentSport',current_sport)
             else '{}'::jsonb end order by scope_id,placement) from opportunities),'[]'),
        'roster',coalesce((select jsonb_agg(jsonb_build_object('collegeId',id,'slug',slug,'nameEn',name_en,'nameZh',name_zh,
          'participationEligible',participation,'rankingEligible',ranking,'eligibilityDecisionId',eligibility_id) order by id)
          from college_rows where on_roster),'[]'),
        'ledgerEntries',coalesce((select jsonb_agg(id order by id) from postings),'[]'),
        'batches',coalesce((select jsonb_agg(distinct batch_id order by batch_id) from postings),'[]'),
        'ruleReleases',coalesce((select jsonb_agg(id order by id) from (select rule_release_id id from postings union
          select rule_release_id from opportunities) rules),'[]'),
        'evidence',coalesce((select jsonb_agg(jsonb_build_object('groupId',group_id,'status',review_status,'token',review_token,
          'reviewed',record->'lastReviewedEvidence','current',record->'currentEvidence') order by group_id) from review_rows),'[]')) basis
    from config cfg
  ), checks as (
    select s.*,championship_private.award_hash(s.basis) basis_hash,
      array_remove(array[
        case when s.plan_id is null then 'noActivePlan' end,
        case when s.plan_id is not null and s.target_key is null then 'scopeNotPlanned' end,
        case when s.target_key is not null and not exists(select 1 from college_rows c where c.on_roster and c.participation) then 'rosterIncomplete' end,
        case when s.target_key is not null and s.required_count=0 then 'noRequiredOpportunities' end,
        case when s.required_count<>s.resolved_count then 'pendingOpportunities' end,
        case when exists(select 1 from opportunities where sport_mismatch) then 'sportAttributionChanged' end,
        case when s.review_count>0 then 'outstandingReconciliation' end,
        case when s.unclassified_count>0 then 'unclassifiedPostings' end,
        case when cardinality(s.missing_policy_refs)>0 or exists(select 1 from opportunities where required and rule_status not in ('active','retired'))
          then 'scoringPolicyIncomplete' end
      ],null) blockers
    from summaries s
  ), flags as (
    select c.*,coalesce(c.previous_hash=c.basis_hash,false) and cardinality(c.blockers)=0 current_release
    from checks c
  ), rows as (
    select c.id,c.slug,c.total,r.rank,
      jsonb_build_object('college',jsonb_build_object('id',c.id,'slug',c.slug,'name',jsonb_build_object('en',c.name_en,'zh',c.name_zh)),
        'participationEligible',c.participation,'rankingEligible',c.ranking,
        'eligibility',case when not c.on_roster then 'notApplicable' when c.ranking then 'eligible' else 'excluded' end,
        'postedPoints',c.total::numeric::text,'pointsState',case when c.total is null then 'missing' when c.total<>0 then 'posted'
          when c.has_nonzero then 'netZero' else 'explicitZero' end,
        'certifiedPoints',case when c.ranking then coalesce(c.total,0.000000)::text else c.total::text end,'rank',r.rank) frozen
    from college_rows c left join ranked r on r.id=c.id
  ), snapshot as (
    select f.*, jsonb_build_object('scope',selector-'key','planId',f.plan_id,'planVersion',f.plan_version,'isDemo',f.is_demo,
      'status','certified','requiredCount',f.required_count,'resolvedCount',f.resolved_count,'outstandingReviewCount',0,'unclassifiedPostingCount',0,
      'rows',coalesce((select jsonb_agg(r.frozen order by r.rank nulls last,r.total desc nulls last,r.slug,r.id) from rows r),'[]'),
      'championCollegeIds',case when f.scope_kind='season' and f.title_has_award then coalesce((select jsonb_agg(id order by id) from ranked where rank=1),'[]') else '[]'::jsonb end) frozen
    from flags f
  )
  select jsonb_build_object('basis',s.basis,'basisHash',s.basis_hash,'frozen',s.frozen,
    'readiness',jsonb_build_object('scope',selector-'key','planId',s.plan_id,'planVersion',s.plan_version,
      'reviewToken',championship_private.award_hash(jsonb_build_array(s.basis_hash,s.previous_id,s.blockers)),
      'blockers',s.blockers,'canCertify',cardinality(s.blockers)=0 and not s.current_release,
      'alreadyCurrent',s.current_release,'missingPolicyReferences',s.missing_policy_refs,
      'opportunities',s.basis->'opportunities','roster',s.basis->'roster',
      'unresolvedOpportunities',coalesce((select jsonb_agg(jsonb_build_object('scopeId',scope_id,'placement',placement,'state',state)
        order by scope_id,placement) from opportunities where required and state in ('pending','reopened')),'[]'),
      'sportAttributionMismatches',coalesce((select jsonb_agg(jsonb_build_object('scopeId',scope_id,'placement',placement,
        'approvedSport',approved_sport,'currentSport',current_sport) order by scope_id,placement)
        from opportunities where sport_mismatch),'[]'),
      'outstandingGroupIds',coalesce((select jsonb_agg(group_id order by group_id) from review_rows where required_scope and review_status='outstanding'),'[]'),
      'unclassifiedEntryIds',coalesce((select jsonb_agg(id order by id) from postings where not classified or not on_roster),'[]')),
    'public',case when s.current_release then s.previous_snapshot else s.frozen||jsonb_build_object(
      'status',case when s.plan_id is null or s.target_key is null then 'unplanned' when s.review_count>0 then 'underReview'
        when cardinality(s.blockers)>0 then 'pending' else 'ready' end,
      'rows',coalesce((select jsonb_agg(r.frozen||'{"certifiedPoints":null,"rank":null}' order by r.total desc nulls last,r.slug,r.id) from rows r),'[]'),
      'championCollegeIds','[]'::jsonb,'outstandingReviewCount',s.review_count,'unclassifiedPostingCount',s.unclassified_count,
      'certification',null,'staleCertificationId',s.previous_id,'updatedAt',s.updated_at) end)
  from snapshot s;
$$;

create or replace function championship_private.write_certification(action text, request uuid, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
<<certification_write>>
declare
  actor uuid:=championship_private.award_admin();
  fingerprint text;
  prior public.admin_audit_log;
  p championship_private.certification_plans;
  selector jsonb;
  sy uuid;
  pid uuid;
  sid uuid;
  scope_key text;
  position_no integer;
  state text;
  reason text;
  support_ref text;
  group_id uuid;
  college_id uuid;
  participation boolean;
  ranking boolean;
  expected_id uuid;
  current_id uuid;
  current_version integer;
  last_state text;
  disposition_status text;
  result jsonb;
  readiness jsonb;
  reply jsonb;
  audit_id uuid;
  event_id uuid:=gen_random_uuid();
  at_time timestamptz;
begin
  if action='certify_championship_standings' and current_setting('transaction_isolation')<>'read committed' then
    raise sqlstate 'PT422' using message='Certification requires READ COMMITTED';
  end if;
  if request is null or jsonb_typeof(input) is distinct from 'object' then raise sqlstate 'PT422'; end if;
  fingerprint:=championship_private.award_hash(input);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||':'||action||':'||request::text,0));
  select * into prior from public.admin_audit_log a where a.actor_id=actor and a.action=write_certification.action and a.request_id=request;
  if found then
    if prior.request_fingerprint<>fingerprint then raise sqlstate 'PT409'; end if;
    return prior.response_snapshot;
  end if;

  case action
    when 'approve_championship_certification_plan','activate_championship_certification_plan' then
      if action='approve_championship_certification_plan' then
        perform championship_private.award_keys(input,array['id','reason']);
      else
        perform championship_private.award_keys(input,array['id','expectedActivePlanId','reason']);
        if input->'expectedActivePlanId'<>'null'::jsonb then expected_id:=championship_private.award_id(input->'expectedActivePlanId'); end if;
      end if;
      pid:=championship_private.award_id(input->'id');
      select season_id into sy from championship_private.certification_plans where id=pid;
      if not found then raise sqlstate 'PT404'; end if;
    when 'record_championship_opportunity_disposition' then
      perform championship_private.award_keys(input,array['scopeId','placement','state','expectedDispositionId','reason'],array['supportRef']);
      sid:=championship_private.award_id(input->'scopeId');
      position_no:=championship_private.award_positive_integer(input->'placement');
      state:=championship_private.award_text(input->'state',10);
      if state not in ('noAward','cancelled','reopened') then raise sqlstate 'PT422'; end if;
      if input ? 'supportRef' then support_ref:=championship_private.award_text(input->'supportRef',500); end if;
      if state='cancelled' and support_ref is null then raise sqlstate 'PT422'; end if;
      if input->'expectedDispositionId'<>'null'::jsonb then expected_id:=championship_private.award_id(input->'expectedDispositionId'); end if;
      select season_id into sy from championship_private.award_scopes where id=sid;
      if not found then raise sqlstate 'PT404'; end if;
    when 'record_championship_certification_eligibility' then
      perform championship_private.award_keys(input,array['scope','collegeId','participationEligible','rankingEligible','expectedDecisionId','reason']);
      selector:=championship_private.certification_selector(input->'scope');
      college_id:=championship_private.award_id(input->'collegeId');
      if jsonb_typeof(input->'participationEligible') is distinct from 'boolean' or jsonb_typeof(input->'rankingEligible') is distinct from 'boolean'
        then raise sqlstate 'PT422'; end if;
      participation:=(input->>'participationEligible')::boolean;
      ranking:=(input->>'rankingEligible')::boolean;
      if not participation and ranking then raise sqlstate 'PT422'; end if;
      if input->'expectedDecisionId'<>'null'::jsonb then expected_id:=championship_private.award_id(input->'expectedDecisionId'); end if;
    when 'certify_championship_standings' then
      perform championship_private.award_keys(input,array['scope','expectedPlanId','expectedReviewToken']);
      selector:=championship_private.certification_selector(input->'scope');
      pid:=championship_private.award_id(input->'expectedPlanId');
      if jsonb_typeof(input->'expectedReviewToken') is distinct from 'string' or input->>'expectedReviewToken' !~ '^[0-9a-f]{64}$'
        then raise sqlstate 'PT422'; end if;
    else raise sqlstate 'PT422';
  end case;
  if selector is not null then
    sy:=(selector->>'seasonId')::uuid;
    scope_key:=selector->>'key';
  end if;
  if input ? 'reason' then reason:=championship_private.award_text(input->'reason',500); end if;
  perform championship_private.lock_certification_season(sy);
  if action in ('approve_championship_certification_plan','activate_championship_certification_plan') then
    select * into strict p from championship_private.certification_plans where id=pid for update;
    perform championship_private.certification_operator(p.id,actor,'managePlan');
    if p.status is distinct from (case when action='approve_championship_certification_plan' then 'draft' else 'approved' end)
      then raise sqlstate 'PT409'; end if;
    perform championship_private.lock_certification_inputs(sy);
    if action='activate_championship_certification_plan' then
      select id,version into current_id,current_version
        from championship_private.certification_plans where season_id=sy and status='active' for update;
      if current_id is distinct from expected_id or p.version<=current_version
        or exists (select 1 from championship_private.certification_sport_attribution(p.id) where mismatch)
        then raise sqlstate 'PT409'; end if;
    end if;
    perform championship_private.validate_certification_plan(p);
    event_id:=p.id;
    reply:=jsonb_build_object('id',p.id,'seasonId',sy,'version',p.version,
      'status',case when action='approve_championship_certification_plan' then 'approved' else 'active' end);
  else
    select * into p from championship_private.certification_plans where season_id=sy and status='active' for update;
    if not found then raise sqlstate 'PT409'; end if;
    if action='record_championship_opportunity_disposition' then
      perform championship_private.certification_operator(p.id,actor,'manageOpportunities');
      perform championship_private.lock_award_scope(sid);
      if not exists (select 1 from championship_private.certification_plan_slots ps where ps.plan_id=p.id
        and (ps.scope_id,ps.placement)=(sid,position_no)) then raise sqlstate 'PT422'; end if;
      select d.id,d.state into current_id,last_state from championship_private.certification_dispositions d
        where (d.scope_id,d.placement)=(sid,position_no) order by d.ordinal desc limit 1;
      select op.group_id into group_id from championship_private.occupied_positions op where (op.scope_id,op.placement)=(sid,position_no)
        and op.released_batch_id is null;
      select c.outcome_status into disposition_status from championship_private.award_scopes s
        join championship_private.award_competitions c on c.id=s.competition_id where s.id=sid;
      if current_id is distinct from expected_id or group_id is not null or state is not distinct from last_state
        or (state='reopened' and coalesce(last_state not in ('noAward','cancelled'),true)
          and not exists(select 1 from championship_private.occupied_positions op where (op.scope_id,op.placement)=(sid,position_no)
            and op.released_batch_id is not null))
        or (state='noAward' and disposition_status<>'completed') or (state='cancelled' and disposition_status<>'cancelled')
        then raise sqlstate 'PT409'; end if;
      reply:=jsonb_build_object('id',event_id,'planId',p.id,'scopeId',sid,'placement',position_no,'state',state);
    elsif action='record_championship_certification_eligibility' then
      perform championship_private.certification_operator(p.id,actor,'manageEligibility');
      if not exists (select 1 from championship_private.certification_plan_targets t where (t.plan_id,t.scope_key)=(p.id,certification_write.scope_key))
        or not exists (select 1 from championship_private.certification_roster rr where (rr.plan_id,rr.college_id)=(p.id,certification_write.college_id))
        then raise sqlstate 'PT422'; end if;
      select d.id into current_id from championship_private.certification_eligibility_decisions d
        where (d.season_id,d.scope_key,d.college_id)=(sy,certification_write.scope_key,certification_write.college_id) order by ordinal desc limit 1;
      if current_id is distinct from expected_id then raise sqlstate 'PT409'; end if;
      reply:=jsonb_build_object('id',event_id,'planId',p.id,'scope',selector-'key','collegeId',college_id,
        'participationEligible',participation,'rankingEligible',ranking);
    else
      perform championship_private.certification_operator(p.id,actor,'certify');
      if p.id<>pid then raise sqlstate 'PT409'; end if;
      perform championship_private.lock_certification_inputs(sy);
      -- The separate statement after locks gets a current snapshot under READ COMMITTED.
      selector:=championship_private.certification_selector(input->'scope');
      result:=championship_private.certification_state(selector);
      readiness:=result->'readiness';
      if readiness->>'reviewToken' is distinct from input->>'expectedReviewToken' or not (readiness->>'canCertify')::boolean
        then raise sqlstate 'PT409'; end if;
      select ptr.certification_id into current_id from championship_private.current_standings_certifications ptr
        where (ptr.season_id,ptr.scope_key)=(sy,certification_write.scope_key);
      at_time:=clock_timestamp();
      reply:=(result->'frozen')||jsonb_build_object('certification',jsonb_build_object('id',event_id,'publishedAt',at_time,
        'previousCertificationId',current_id),'staleCertificationId',null,'updatedAt',at_time);
    end if;
  end if;

  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes,response_snapshot)
    values(actor,write_certification.action,'championship_certification',event_id,request,fingerprint,
      jsonb_build_object('validatedInput',input,'basisHash',result->'basisHash'),reply) returning id into audit_id;
  case action
    when 'approve_championship_certification_plan' then
      insert into championship_private.certification_plan_sports(plan_id,scope_id,competition_sport_id,sport_id,division_key)
        select distinct p.id,s.id,s.competition_sport_id,slot.sport_id,slot.division_key
        from championship_private.certification_plan_slots ps
        join championship_private.award_scopes s on s.id=ps.scope_id and s.domain='sports'
        left join public.competition_sports slot on slot.id=s.competition_sport_id
        where ps.plan_id=p.id;
      update championship_private.certification_plans set status='approved',approval_audit_id=audit_id where id=p.id;
    when 'activate_championship_certification_plan' then
      update championship_private.certification_plans set status='retired' where id=current_id;
      update championship_private.certification_plans set status='active',activation_audit_id=audit_id where id=p.id;
    when 'record_championship_opportunity_disposition' then
      insert into championship_private.certification_dispositions(id,plan_id,scope_id,placement,state,reason,support_ref,audit_id)
        values(event_id,p.id,sid,position_no,state,reason,support_ref,audit_id);
    when 'record_championship_certification_eligibility' then
      insert into championship_private.certification_eligibility_decisions(id,plan_id,season_id,scope_key,college_id,participation_eligible,ranking_eligible,reason,audit_id)
        values(event_id,p.id,sy,scope_key,college_id,participation,ranking,reason,audit_id);
    else
      insert into championship_private.standings_certifications(id,season_id,scope_key,plan_id,plan_version,previous_id,
        basis_hash,basis,snapshot,published_by,published_at,audit_id)
        values(event_id,sy,scope_key,p.id,p.version,current_id,result->>'basisHash',result->'basis',reply,actor,at_time,audit_id);
      insert into championship_private.current_standings_certifications(season_id,scope_key,certification_id)
        values(sy,scope_key,event_id)
        on conflict on constraint current_standings_certifications_pkey do update set certification_id=excluded.certification_id;
  end case;
  return reply;
exception when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
  when unique_violation then raise sqlstate 'PT409';
end $$;

commit;
