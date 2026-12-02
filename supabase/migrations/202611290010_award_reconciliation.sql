begin;

create table championship_private.academic_evidence_versions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references championship_private.academic_evidence(group_id) on delete restrict,
  previous_id uuid,
  outcome jsonb not null check (jsonb_typeof(outcome)='object'),
  created_by uuid not null references public.profiles on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  approved_by uuid references public.profiles on delete restrict,
  approved_at timestamptz,
  unique (id,group_id),
  foreign key (previous_id,group_id) references championship_private.academic_evidence_versions(id,group_id) on delete restrict,
  check ((approved_at is null)=(approved_by is null)),
  check (approved_at >= created_at)
);
create unique index academic_one_approved_successor on championship_private.academic_evidence_versions(group_id,previous_id)
  nulls not distinct where approved_at is not null;
create index academic_latest_approved on championship_private.academic_evidence_versions(group_id,approved_at desc,id desc)
  where approved_at is not null;

create table championship_private.reconciliation_decisions (
  id uuid primary key default gen_random_uuid(),
  decision_no bigint generated always as identity unique,
  group_id uuid not null references championship_private.outcome_groups on delete restrict,
  decision text not null check (decision in ('confirm','reverse','replace')),
  reason text not null check (reason ~ '[^[:space:]]' and length(reason)<=500),
  reviewed_evidence jsonb not null,
  review_reasons text[] not null,
  review_token text not null,
  actor_id uuid not null references public.profiles on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  batch_id uuid unique references championship_private.publication_batches on delete restrict,
  award_group_id uuid references championship_private.outcome_groups on delete restrict,
  audit_id uuid not null unique references public.admin_audit_log on delete restrict,
  check ((decision='confirm')=(batch_id is null)),
  check ((decision='replace')=(award_group_id is not null))
);
create index reconciliation_last_confirmation on championship_private.reconciliation_decisions(group_id,decision_no desc)
  where decision='confirm';
create index reconciliation_active_groups on championship_private.occupied_positions(group_id) where released_batch_id is null;
create index reconciliation_scope_group on championship_private.outcome_groups(scope_id,id);
create index reconciliation_competition_scopes on championship_private.award_scopes(competition_id,id);

alter table championship_private.academic_evidence_versions enable row level security;
alter table championship_private.reconciliation_decisions enable row level security;
revoke all on championship_private.academic_evidence_versions, championship_private.reconciliation_decisions
  from public, anon, authenticated, service_role;
revoke all on sequence championship_private.reconciliation_decisions_decision_no_seq from public, anon, authenticated, service_role;

create function championship_private.guard_academic_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='INSERT' then
    if new.approved_at is not null or new.approved_by is not null then raise sqlstate 'PT409'; end if;
    perform championship_private.require_current_admin(new.created_by);
  else
    if old.approved_at is not null or new.approved_by is null or
      (to_jsonb(new)-array['approved_by','approved_at']) is distinct from (to_jsonb(old)-array['approved_by','approved_at'])
      then raise sqlstate 'PT409'; end if;
    perform championship_private.require_current_admin(new.approved_by);
    new.approved_at:=statement_timestamp();
  end if;
  return new;
end $$;
create trigger academic_version_guard before insert or update on championship_private.academic_evidence_versions
  for each row execute function championship_private.guard_academic_version();
create trigger academic_version_no_delete before delete on championship_private.academic_evidence_versions
  for each row execute function championship_private.reject_history_edit();
create trigger academic_version_no_truncate before truncate on championship_private.academic_evidence_versions
  for each statement execute function championship_private.reject_history_edit();
create trigger reconciliation_no_edit before update or delete on championship_private.reconciliation_decisions
  for each row execute function championship_private.reject_history_edit();
create trigger reconciliation_no_truncate before truncate on championship_private.reconciliation_decisions
  for each statement execute function championship_private.reject_history_edit();

-- Use the approved lineage tip, never the latest pending draft or a public result projection.
create function championship_private.current_academic_version(target uuid)
returns championship_private.academic_evidence_versions
language sql stable set search_path = '' as $$
  select v from championship_private.academic_evidence_versions v
  where v.group_id=target and v.approved_at is not null and not exists (
    select 1 from championship_private.academic_evidence_versions child
      where child.group_id=target and child.previous_id=v.id and child.approved_at is not null)
  order by v.approved_at desc,v.id desc limit 1;
$$;

-- This set-oriented read is shared by the administrator queue, write validation and future certification.
create function championship_private.award_review_rows(p_season uuid default null,p_competition uuid default null,
  p_sport uuid default null,p_domain text default null,p_college uuid default null,p_group uuid default null,
  p_after uuid default null,p_include_inactive boolean default false)
returns table(group_id uuid, reason_codes text[], review_status text, review_token text, record jsonb)
language sql stable set search_path = '' as $$
  with groups as not materialized (
    select g.*,s.competition_id,s.season_id,s.domain,s.competition_sport_id,sp.sport_id,
      c.sports_edition_id,c.eligibility,c.outcome_status,e.status edition_status,y.is_demo,
      pol.basis,pol.required_match_ids,pol.scope_id policy_id,pol.reviewer_policy,pol.authorization_ref,pol.academic_standard_ref,
      exists (select 1 from championship_private.occupied_positions p where p.group_id=g.id and p.released_batch_id is null) active
    from championship_private.outcome_groups g join championship_private.award_scopes s on s.id=g.scope_id
    join championship_private.award_competitions c on c.id=s.competition_id join public.seasons y on y.id=s.season_id
    left join public.competitions e on e.id=c.sports_edition_id
    left join public.competition_sports sp on sp.id=s.competition_sport_id
    left join championship_private.scope_publication_policy pol on pol.scope_id=s.id
    where g.sealed_at is not null and (p_group is null or g.id=p_group) and (p_after is null or g.id>p_after)
      and (p_season is null or s.season_id=p_season) and (p_competition is null or c.id=p_competition)
      and (p_sport is null or sp.sport_id=p_sport or (s.competition_sport_id is null and exists (
        select 1 from championship_private.match_evidence ev join public.matches m on m.id=ev.match_id
        join public.competition_sports slot on slot.id=m.competition_sport_id where ev.group_id=g.id and slot.sport_id=p_sport)))
      and (p_domain is null or s.domain=p_domain)
      and (p_college is null or exists (select 1 from championship_private.award_recipients rr where rr.group_id=g.id and rr.college_id=p_college))
  ), evidence as (
    select g.*,r.recipients,r.eligible,r.college_ids,old_s.matches original_matches,old_s.ids original_ids,
      current_s.matches current_matches,current_s.current_ids,current_s.available,current_s.eligible_fixtures,current_s.participants_ok,
      av.id academic_version_id,av.outcome academic_current,av.approved_by,av.approved_at,
      a.integrity_sha256 original_hash,d.id last_decision,d.reviewed_evidence,
      r.points_total
    from groups g
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object('collegeId',l.college_id,'points',l.points::text) order by l.college_id),'[]') recipients,
        coalesce(bool_and(el.status='eligible' and co.is_demo=g.is_demo),false) eligible,
        array_agg(l.college_id order by l.college_id) college_ids, coalesce(sum(l.points),0)::text points_total
      from championship_private.award_ledger l join championship_private.award_eligibility el
        on (el.scope_id,el.college_id)=(l.scope_id,l.college_id) join public.colleges co on co.id=l.college_id
      where l.group_id=g.id and l.kind='credit'
    ) r
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object('matchId',ev.match_id,'revisionNo',ev.revision_no) order by ev.match_id),'[]') matches,
        array_agg(ev.match_id order by ev.match_id) ids
      from championship_private.match_evidence ev where ev.group_id=g.id and g.domain='sports'
    ) old_s
    cross join lateral (
      select coalesce(jsonb_agg(jsonb_build_object('matchId',ids.id,'revisionNo',case when h.visible_kind='published' then h.visible_revision_no end)
          order by ids.id),'[]') matches,
        array_agg(ids.id order by ids.id) current_ids,
        coalesce(bool_and(h.visible_kind='published' and h.visible_revision_no is not null and rr.match_id is not null),false) available,
        coalesce(bool_and(m.id is not null and m.competition_id=g.sports_edition_id and m.is_demo=g.is_demo
          and (g.competition_sport_id is null or m.competition_sport_id=g.competition_sport_id)
          and m.status='completed' and (g.edition_status='archived' or m.visibility='published')),false) eligible_fixtures,
        not exists (select 1 from unnest(r.college_ids) recipient(id) where not exists (
          select 1 from public.matches participants where participants.id=any(coalesce(g.required_match_ids,old_s.ids))
            and recipient.id in (participants.home_college_id,participants.away_college_id))) participants_ok
      from (select distinct id from unnest(coalesce(g.required_match_ids,old_s.ids)) manifest(id) where g.domain='sports') ids
      left join public.matches m on m.id=ids.id left join public.match_results h on h.match_id=m.id
      left join public.match_result_revisions rr on (rr.match_id,rr.revision_no,rr.kind)=(h.match_id,h.visible_revision_no,h.visible_kind)
    ) current_s
    left join championship_private.academic_evidence a on a.group_id=g.id
    left join lateral championship_private.current_academic_version(g.id) av on g.domain='academic'
    left join lateral (select x.id,x.reviewed_evidence from championship_private.reconciliation_decisions x
      where x.group_id=g.id and x.decision='confirm' order by x.decision_no desc limit 1) d on true
    where g.active or p_include_inactive
  ), snapshots as (
    select e.*,
      case when e.domain='sports' then jsonb_build_object('kind','sports',
        'basis',case when cardinality(e.original_ids)=1 then 'decisive_match' else 'tournament' end,'matches',e.original_matches)
      else jsonb_build_object('kind','academic','versionId',null,'placement',e.placement,'collegeIds',e.college_ids,
        'sha256',e.original_hash,'reviewedBy',e.reviewed_by,'reviewedAt',e.reviewed_at) end original_evidence,
      case when e.domain='sports' then jsonb_build_object('kind','sports','basis',e.basis,'matches',e.current_matches)
      when e.academic_version_id is not null then jsonb_build_object('kind','academic','versionId',e.academic_version_id,
        'placement',e.academic_current->'placement','collegeIds',(select jsonb_agg(c order by c) from jsonb_array_elements(e.academic_current->'collegeIds') c),
        'sha256',e.academic_current#>'{evidence,sha256}','reviewedBy',e.approved_by,'reviewedAt',e.approved_at)
      end current_evidence
    from evidence e
  ), compared as (
    select s.*,coalesce(s.reviewed_evidence,s.original_evidence) last_reviewed,
      coalesce(s.current_evidence,s.original_evidence) authoritative
    from snapshots s
  ), flagged as (
    select c.*,case when not c.active then '{}'::text[] else array_remove(array[
      case when c.eligibility<>'eligible' or c.outcome_status<>'completed' or not c.eligible then 'award_eligibility_changed' end,
      case when c.policy_id is null or (not c.is_demo and (c.authorization_ref is null or c.reviewer_policy<>'independent'
        or (c.domain='academic' and c.academic_standard_ref is null))) or ((c.domain='academic') is distinct from (c.basis='academic'))
        or (c.domain='sports' and cardinality(c.required_match_ids) is distinct from cardinality(c.current_ids)) then 'publication_policy_unavailable' end,
      case when c.domain='sports' and (not c.available or c.edition_status='draft') then 'sports_evidence_unavailable' end,
      case when c.domain='sports' and (not c.eligible_fixtures or not c.participants_ok) then 'sports_evidence_ineligible' end,
      case when c.domain='sports' and (c.last_reviewed->>'basis' is distinct from c.authoritative->>'basis'
        or (select array_agg(v->>'matchId' order by v->>'matchId') from jsonb_array_elements(c.last_reviewed->'matches') v)
          is distinct from (select array_agg(v->>'matchId' order by v->>'matchId') from jsonb_array_elements(c.authoritative->'matches') v))
        then 'sports_manifest_changed' end,
      case when c.domain='sports' and exists (select 1 from jsonb_array_elements(c.last_reviewed->'matches') a
        join jsonb_array_elements(c.authoritative->'matches') b on a->>'matchId'=b->>'matchId'
        where b->>'revisionNo' is not null and a->>'revisionNo' is distinct from b->>'revisionNo') then 'sports_result_superseded' end,
      case when c.domain='academic' and c.last_reviewed->'versionId' is distinct from c.authoritative->'versionId' then 'academic_evidence_superseded' end
    ],null) end reasons
    from compared c
  ), views as (
    select f.*,case when not f.active then 'inactive' when cardinality(f.reasons)>0 then 'outstanding'
      when f.last_decision is not null then 'resolved' else 'current' end status,
      championship_private.award_hash(jsonb_build_array(f.id,f.active,f.last_decision,f.last_reviewed,f.authoritative,f.reasons,
        f.rule_release_id,f.reviewer_policy,f.authorization_ref,f.academic_standard_ref)) token
    from flagged f
  )
  select id,reasons,status,token,jsonb_build_object('groupId',id,'seasonId',season_id,'competitionId',competition_id,
    'domain',domain,'sportId',sport_id,'competitionSportId',competition_sport_id,'scopeId',scope_id,'placement',placement,
    'recipients',recipients,'pointsTotal',points_total,'ruleReleaseId',rule_release_id,'isDemo',is_demo,
    'originalEvidence',original_evidence,'lastReviewedEvidence',last_reviewed,'currentEvidence',authoritative,
    'reasonCodes',reasons,'status',status,'expectedToken',token)
  from views;
$$;

create function championship_private.has_outstanding_award_reconciliation(p_season uuid,p_competition uuid default null,
  p_sport uuid default null,p_domain text default null) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from championship_private.award_review_rows(p_season,p_competition,p_sport,p_domain) r
    where r.review_status='outstanding');
$$;

create function championship_private.lock_reconciliation_inputs(g championship_private.outcome_groups,
  scope championship_private.award_scopes) returns void
language plpgsql set search_path = '' as $$
declare fixtures uuid[];
begin
  perform 1 from public.seasons where id=scope.season_id for share;
  select required_match_ids into fixtures from championship_private.scope_publication_policy where scope_id=scope.id for share;
  perform 1 from championship_private.rule_releases where id=g.rule_release_id for share;
  perform 1 from championship_private.award_eligibility el join championship_private.award_recipients r
    on (r.scope_id,r.college_id)=(el.scope_id,el.college_id) where r.group_id=g.id order by el.college_id for share of el;
  if scope.domain='sports' then
    if fixtures is null then
      select array_agg(ev.match_id order by ev.match_id) into fixtures from championship_private.match_evidence ev where ev.group_id=g.id;
    end if;
    perform 1 from public.matches m where m.id=any(fixtures) order by m.id for update;
    perform 1 from public.match_results h where h.match_id=any(fixtures) order by h.match_id for update;
  end if;
end $$;

create function championship_private.academic_version_record(v championship_private.academic_evidence_versions) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',v.id,'groupId',v.group_id,'previousVersionId',v.previous_id,'outcome',v.outcome,
    'createdBy',v.created_by,'createdAt',v.created_at,'approvedBy',v.approved_by,'approvedAt',v.approved_at);
$$;

create function championship_private.write_reconciliation(action text, request uuid, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  actor uuid := championship_private.award_admin();
  fingerprint text;
  receipt public.admin_audit_log;
  g championship_private.outcome_groups;
  scope championship_private.award_scopes;
  version_row championship_private.academic_evidence_versions;
  latest championship_private.academic_evidence_versions;
  candidate championship_private.award_candidates;
  policy championship_private.scope_publication_policy;
  review record;
  target uuid;
  parent_version uuid;
  decision text;
  reason text;
  changes jsonb;
  reply jsonb;
  nested_reply jsonb;
  audit_id uuid;
  new_id uuid;
  recipient_ids uuid[];
  demo boolean;
begin
  if request is null or jsonb_typeof(input) is distinct from 'object' then raise sqlstate 'PT422'; end if;
  fingerprint:=championship_private.award_hash(input);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||':'||action||':'||request::text,0));
  select * into receipt from public.admin_audit_log a where a.actor_id=actor and a.action=write_reconciliation.action and a.request_id=request;
  if found then
    if receipt.request_fingerprint<>fingerprint then raise sqlstate 'PT409'; end if;
    return receipt.response_snapshot;
  end if;
  if action='approve_championship_academic_evidence_version' then
    perform championship_private.award_keys(input,array['id','reason']);
    select * into version_row from championship_private.academic_evidence_versions where id=championship_private.award_id(input->'id');
    if not found then raise sqlstate 'PT404'; end if;
    target:=version_row.group_id;
  elsif action='create_championship_academic_evidence_draft' then
    perform championship_private.award_keys(input,array['groupId','outcome'],array['previousVersionId']);
    target:=championship_private.award_id(input->'groupId');
    if input ? 'previousVersionId' then parent_version:=championship_private.award_id(input->'previousVersionId'); end if;
  else
    perform championship_private.award_keys(input,array['groupId','expectedToken','decision','reason'],array['candidateId','expectedCandidateVersion']);
    target:=championship_private.award_id(input->'groupId');
    decision:=championship_private.award_text(input->'decision',10);
    if decision not in ('confirm','reverse','replace') or
      ((decision='replace') <> (input ? 'candidateId')) or ((decision='replace') <> (input ? 'expectedCandidateVersion'))
      then raise sqlstate 'PT422'; end if;
    if jsonb_typeof(input->'expectedToken') is distinct from 'string' or input->>'expectedToken' !~ '^[0-9a-f]{64}$'
      then raise sqlstate 'PT422'; end if;
  end if;
  if input ? 'reason' then reason:=championship_private.award_text(input->'reason',500); end if;
  select * into g from championship_private.outcome_groups where id=target and sealed_at is not null;
  if not found then raise sqlstate 'PT404'; end if;
  scope:=championship_private.lock_award_scope(g.scope_id);
  perform championship_private.lock_reconciliation_inputs(g,scope);
  perform championship_private.check_award_group(scope.id,g.id,1);

  if decision is null then
    if scope.domain<>'academic' then raise sqlstate 'PT422'; end if;
    select is_demo into demo from public.seasons where id=scope.season_id;
    select * into policy from championship_private.scope_publication_policy where scope_id=scope.id;
    if policy.basis is distinct from 'academic' or (not demo and (policy.reviewer_policy<>'independent'
        or policy.authorization_ref is null or policy.academic_standard_ref is null)) then raise sqlstate 'PT409'; end if;
    latest:=championship_private.current_academic_version(g.id);
    if action='create_championship_academic_evidence_draft' then
      if parent_version is distinct from latest.id then raise sqlstate 'PT409'; end if;
      perform championship_private.award_outcome_shape(input->'outcome','academic');
    else
      select * into strict version_row from championship_private.academic_evidence_versions where id=version_row.id for update;
      if version_row.approved_at is not null or version_row.previous_id is distinct from latest.id then raise sqlstate 'PT409'; end if;
      if policy.reviewer_policy='independent' and version_row.created_by=actor then raise sqlstate 'PT403'; end if;
    end if;
    select array_agg(championship_private.award_id(value)) into recipient_ids
      from jsonb_array_elements(coalesce(input->'outcome',version_row.outcome)->'collegeIds');
    perform 1 from championship_private.award_eligibility el where el.scope_id=scope.id and el.college_id=any(recipient_ids)
      order by el.college_id for share;
    if (select count(*) from championship_private.award_eligibility el join public.colleges c on c.id=el.college_id
      where el.scope_id=scope.id and el.college_id=any(recipient_ids) and el.status='eligible' and c.is_demo=demo)
      <>cardinality(recipient_ids) or championship_private.award_positive_integer(coalesce(input->'outcome',version_row.outcome)->'placement')>8
      then raise sqlstate 'PT422'; end if;
    if action='create_championship_academic_evidence_draft' then
      insert into championship_private.academic_evidence_versions(group_id,previous_id,outcome,created_by)
        values(g.id,parent_version,input->'outcome',actor) returning * into version_row;
    else
      update championship_private.academic_evidence_versions set approved_by=actor where id=version_row.id returning * into version_row;
    end if;
    reply:=championship_private.academic_version_record(version_row);
    insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes,response_snapshot)
      values(actor,write_reconciliation.action,'championship_academic_evidence',version_row.id,request,fingerprint,
        jsonb_build_object('groupId',g.id,'previousVersionId',version_row.previous_id,'reason',reason),reply);
    return reply;
  end if;

  select * into strict review from championship_private.award_review_rows(p_group=>g.id);
  if review.review_status<>'outstanding' or review.review_token is distinct from input->>'expectedToken' then raise sqlstate 'PT409'; end if;
  if decision='confirm' then
    if review.reason_codes && array['award_eligibility_changed','publication_policy_unavailable',
        'sports_evidence_unavailable','sports_evidence_ineligible'] then raise sqlstate 'PT409'; end if;
    if scope.domain='academic' and ((review.record#>'{currentEvidence,collegeIds}') is distinct from
      (review.record#>'{originalEvidence,collegeIds}') or (review.record#>>'{currentEvidence,placement}')::integer<>g.placement)
      then raise sqlstate 'PT409'; end if;
    -- Recheck the pinned immutable schedule against historical credits. Retirement is permitted.
    if exists (select 1 from championship_private.award_ledger l where l.group_id=g.id and l.kind='credit'
      and l.points is distinct from (select round(avg(v.points),6) from championship_private.occupied_positions p
        join championship_private.placement_values v on (v.rule_release_id,v.placement)=(g.rule_release_id,p.placement)
        where p.group_id=g.id)) then raise sqlstate 'PT409'; end if;
  elsif decision='reverse' then
    nested_reply:=championship_private.write_award('reverse_championship_award',gen_random_uuid(),
      jsonb_build_object('groupId',g.id,'expectedGroupVersion',1,'reason',reason));
  else
    select * into candidate from championship_private.award_candidates where id=championship_private.award_id(input->'candidateId')
      and scope_id=scope.id and replaces_group_id=g.id for update;
    if not found then raise sqlstate 'PT422'; end if;
    if scope.domain='academic' then
      latest:=championship_private.current_academic_version(g.id);
      if latest.id is null or latest.outcome->'placement' is distinct from candidate.outcome->'placement'
        or latest.outcome->'evidence' is distinct from candidate.outcome->'evidence'
        or (select jsonb_agg(x order by x) from jsonb_array_elements(latest.outcome->'collegeIds') x) is distinct from
          (select jsonb_agg(x order by x) from jsonb_array_elements(candidate.outcome->'collegeIds') x)
        then raise sqlstate 'PT409'; end if;
    end if;
    nested_reply:=championship_private.write_award('replace_championship_award',gen_random_uuid(),
      jsonb_build_object('id',candidate.id,'expectedVersion',championship_private.award_positive_integer(input->'expectedCandidateVersion'),
        'expectedGroupVersion',1,'reason',reason));
  end if;
  new_id:=gen_random_uuid();
  changes:=jsonb_build_object('groupId',g.id,'decision',decision,'reason',reason,'reasonCodes',review.reason_codes);
  reply:=changes||jsonb_build_object('id',new_id,'reviewedEvidence',review.record->'currentEvidence',
    'batchId',nested_reply->'batchId','replacementGroupId',nested_reply->'groupId','createdAt',statement_timestamp());
  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes,response_snapshot)
    values(actor,write_reconciliation.action,'championship_reconciliation',new_id,request,fingerprint,changes,reply) returning id into audit_id;
  insert into championship_private.reconciliation_decisions(id,group_id,decision,reason,reviewed_evidence,review_reasons,
    review_token,actor_id,batch_id,award_group_id,audit_id)
    values(new_id,g.id,decision,reason,review.record->'currentEvidence',review.reason_codes,review.review_token,actor,
      (nested_reply->>'batchId')::uuid,(nested_reply->>'groupId')::uuid,audit_id);
  return reply;
exception when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
  when unique_violation then raise sqlstate 'PT409';
end $$;

create function public.create_championship_academic_evidence_draft(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_reconciliation('create_championship_academic_evidence_draft',p_request_id,p_input);
$$;

create function public.approve_championship_academic_evidence_version(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_reconciliation('approve_championship_academic_evidence_version',p_request_id,p_input);
$$;

create function public.reconcile_championship_award(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_reconciliation('reconcile_championship_award',p_request_id,p_input);
$$;

create function public.read_championship_academic_evidence_version(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v championship_private.academic_evidence_versions;
begin
  perform championship_private.award_admin();
  if p_id is null then raise sqlstate 'PT422'; end if;
  select * into v from championship_private.academic_evidence_versions where id=p_id;
  if not found then raise sqlstate 'PT404'; end if;
  return championship_private.academic_version_record(v);
end $$;

create function public.list_championship_reconciliation_cases(p_filters jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sy uuid; cp uuid; sp uuid; col uuid; after_id uuid; gid uuid; domain text; status_filter text:='outstanding';
  reason_filter text; page_size integer:=25;
begin
  perform championship_private.award_admin();
  perform championship_private.award_keys(p_filters,'{}',array['seasonId','competitionId','sportId','collegeId',
    'groupId','domain','status','reasonCode','afterId','limit']);
  if p_filters ? 'seasonId' then sy:=championship_private.award_id(p_filters->'seasonId'); end if;
  if p_filters ? 'competitionId' then cp:=championship_private.award_id(p_filters->'competitionId'); end if;
  if p_filters ? 'sportId' then sp:=championship_private.award_id(p_filters->'sportId'); end if;
  if p_filters ? 'collegeId' then col:=championship_private.award_id(p_filters->'collegeId'); end if;
  if p_filters ? 'groupId' then gid:=championship_private.award_id(p_filters->'groupId'); end if;
  if p_filters ? 'afterId' then after_id:=championship_private.award_id(p_filters->'afterId'); end if;
  if p_filters ? 'domain' then domain:=championship_private.award_text(p_filters->'domain',8); end if;
  if p_filters ? 'status' then status_filter:=championship_private.award_text(p_filters->'status',12); end if;
  if p_filters ? 'reasonCode' then reason_filter:=championship_private.award_text(p_filters->'reasonCode',40); end if;
  if p_filters ? 'limit' then page_size:=championship_private.award_positive_integer(p_filters->'limit'); end if;
  if page_size>100 or domain not in ('academic','sports') or status_filter not in ('outstanding','resolved','current','inactive','all')
    or reason_filter not in ('award_eligibility_changed','publication_policy_unavailable','sports_evidence_unavailable',
      'sports_evidence_ineligible','sports_manifest_changed','sports_result_superseded','academic_evidence_superseded')
    then raise sqlstate 'PT422'; end if;
  return (with matched as materialized (
    select r.group_id,r.record from championship_private.award_review_rows(sy,cp,sp,domain,col,gid,after_id,
      status_filter in ('inactive','all')) r where (status_filter='all' or r.review_status=status_filter)
      and (reason_filter is null or reason_filter=any(r.reason_codes)) order by r.group_id limit page_size+1
  ), page as (select * from matched order by group_id limit page_size)
  select jsonb_build_object('items',coalesce(jsonb_agg(record order by group_id),'[]'),
    'nextAfterId',case when (select count(*) from matched)>page_size then (array_agg(group_id order by group_id desc))[1] end) from page);
end $$;

do $$
declare api_role text;
declare item record;
begin
  revoke all on all functions in schema championship_private from public, anon, authenticated, service_role;
  for item in select p.oid::regprocedure as routine from pg_catalog.pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('create_championship_academic_evidence_draft','approve_championship_academic_evidence_version',
      'read_championship_academic_evidence_version','reconcile_championship_award','list_championship_reconciliation_cases') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',item.routine);
    execute format('grant execute on function %s to authenticated',item.routine);
    if has_function_privilege('anon',item.routine,'execute') or has_function_privilege('service_role',item.routine,'execute')
      then raise exception 'Unexpected reconciliation entry point grant on %',item.routine; end if;
  end loop;
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(api_role,'championship_private','usage,create') then raise exception 'Unexpected reconciliation schema grant'; end if;
    if has_sequence_privilege(api_role,'championship_private.reconciliation_decisions_decision_no_seq','usage,select,update')
      then raise exception 'Unexpected reconciliation sequence grant'; end if;
    for item in select c.oid::regclass as relation from pg_catalog.pg_class c
      where c.relnamespace='championship_private'::regnamespace and c.relkind='r' loop
      if has_table_privilege(api_role,item.relation,'select,insert,update,delete,truncate,references,trigger') or
        has_any_column_privilege(api_role,item.relation,'select,insert,update,references')
        then raise exception 'Unexpected reconciliation table grant on % for %',item.relation,api_role; end if;
    end loop;
    for item in select p.oid::regprocedure as routine from pg_catalog.pg_proc p where p.pronamespace='championship_private'::regnamespace loop
      if has_function_privilege(api_role,item.routine,'execute') then raise exception 'Unexpected reconciliation helper grant on %',item.routine; end if;
    end loop;
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
