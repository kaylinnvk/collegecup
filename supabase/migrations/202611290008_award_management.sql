begin;

-- Provisioned by trusted release maintenance. No browser configuration operations.
create table championship_private.scope_publication_policy (
  scope_id uuid primary key references championship_private.award_scopes on delete restrict,
  reviewer_policy text not null check (reviewer_policy in ('independent','demo_same_admin')),
  authorization_ref text check (authorization_ref ~ '[^[:space:]]' and length(authorization_ref) <= 300),
  basis text not null check (basis in ('decisive_match','tournament','academic')),
  required_match_ids uuid[] not null default '{}',
  academic_standard_ref text check (academic_standard_ref ~ '[^[:space:]]' and length(academic_standard_ref) <= 300),
  check (array_position(required_match_ids,null) is null),
  check ((basis = 'academic' and cardinality(required_match_ids) = 0)
    or (basis = 'decisive_match' and cardinality(required_match_ids) = 1 and academic_standard_ref is null)
    or (basis = 'tournament' and cardinality(required_match_ids) between 2 and 100 and academic_standard_ref is null))
);

create table championship_private.award_candidates (
  id uuid primary key default gen_random_uuid(),
  scope_id uuid not null references championship_private.award_scopes on delete restrict,
  purpose text not null check (purpose in ('initial','replacement')),
  replaces_group_id uuid,
  version integer not null default 1 check (version > 0),
  state text not null default 'draft' check (state in ('draft','inReview','approved','rejected','published')),
  outcome jsonb not null check (jsonb_typeof(outcome) = 'object'),
  created_by uuid not null references public.profiles on delete restrict,
  created_at timestamptz not null default statement_timestamp(),
  reviewed_by uuid references public.profiles on delete restrict,
  reviewed_at timestamptz,
  approved_fingerprint text,
  published_group_id uuid unique,
  updated_at timestamptz not null default statement_timestamp(),
  foreign key (replaces_group_id,scope_id) references championship_private.outcome_groups(id,scope_id) on delete restrict,
  foreign key (published_group_id,scope_id) references championship_private.outcome_groups(id,scope_id) on delete restrict,
  check ((purpose = 'replacement') = (replaces_group_id is not null)),
  check ((state in ('approved','rejected','published')) = (reviewed_by is not null and reviewed_at is not null)),
  check ((state in ('approved','published')) = (approved_fingerprint is not null)),
  check ((state = 'published') = (published_group_id is not null))
);
create index award_candidate_scope_ids on championship_private.award_candidates(scope_id,id);

alter table championship_private.scope_publication_policy enable row level security;
alter table championship_private.award_candidates enable row level security;
alter table championship_private.academic_evidence add column integrity_sha256 text
  check (integrity_sha256 ~ '^[0-9a-f]{64}$');
revoke all on championship_private.scope_publication_policy, championship_private.award_candidates
  from public, anon, authenticated, service_role;

create function championship_private.award_keys(input jsonb, required text[], optional text[] default '{}') returns void
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(input) is distinct from 'object' or not (input ?& required)
    or input - (required || optional) <> '{}' then raise sqlstate 'PT422'; end if;
end $$;

-- The workflow functions and their API entry points are defined below the shared validators.

create function championship_private.award_id(input jsonb) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(input) is distinct from 'string' then raise sqlstate 'PT422'; end if;
  return (input #>> '{}')::uuid;
exception when invalid_text_representation then raise sqlstate 'PT422';
end $$;

create function championship_private.award_positive_integer(input jsonb) returns integer
language plpgsql immutable set search_path = '' as $$
declare n integer;
begin
  n := private.match_result_integer(input);
  if n < 1 then raise sqlstate 'PT422'; end if;
  return n;
end $$;

create function championship_private.award_text(input jsonb, max_length integer) returns text
language plpgsql immutable set search_path = '' as $$
declare value text := btrim(input #>> '{}');
begin
  if jsonb_typeof(input) is distinct from 'string' or value !~ '[^[:space:]]' or length(value) > max_length
    then raise sqlstate 'PT422'; end if;
  return value;
end $$;

create function championship_private.award_hash(input jsonb) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(input::text,'UTF8')),'hex');
$$;

create function championship_private.award_admin() returns uuid
language plpgsql set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise sqlstate 'PT401'; end if;
  perform championship_private.require_current_admin(actor);
  return actor;
end $$;

-- Take the existing Phase 3 edition lock before any fixture or result-head lock.
-- All commands sharing the award scope serialize before candidate and occupied-position writes.
create function championship_private.lock_award_scope(target uuid) returns championship_private.award_scopes
language plpgsql set search_path = '' as $$
declare scope championship_private.award_scopes; source_edition uuid;
begin
  select * into scope from championship_private.award_scopes where id = target;
  if not found then raise sqlstate 'PT404'; end if;
  select sports_edition_id into source_edition from championship_private.award_competitions where id = scope.competition_id;
  if source_edition is not null then perform 1 from public.competitions where id=source_edition for update; end if;
  perform 1 from championship_private.award_competitions where id=scope.competition_id for share;
  perform 1 from championship_private.award_scopes where id=scope.id for update;
  return scope;
end $$;

create function championship_private.award_candidate_record(c championship_private.award_candidates) returns jsonb
language sql set search_path = '' as $$
  select jsonb_build_object('id',c.id,'scopeId',c.scope_id,'version',c.version,'state',c.state,'purpose',c.purpose,
    'replacesGroupId',c.replaces_group_id,'outcome',c.outcome,'createdBy',c.created_by,'createdAt',c.created_at,
    'reviewedBy',c.reviewed_by,'reviewedAt',c.reviewed_at,'publishedGroupId',c.published_group_id,'updatedAt',c.updated_at,
    'ruleReleaseId',s.rule_release_id,'competitionId',s.competition_id,'seasonId',s.season_id,'domain',s.domain,
    'competitionSportId',s.competition_sport_id,'isDemo',y.is_demo)
  from championship_private.award_scopes s join public.seasons y on y.id=s.season_id where s.id=c.scope_id;
$$;

create function championship_private.award_outcome_shape(input jsonb, domain text) returns void
language plpgsql set search_path = '' as $$
declare item jsonb;
begin
  perform championship_private.award_keys(input,array['placement','collegeIds','evidence','rationale']);
  perform championship_private.award_positive_integer(input->'placement');
  perform championship_private.award_text(input->'rationale',500);
  if jsonb_typeof(input->'collegeIds') is distinct from 'array' then raise sqlstate 'PT422'; end if;
  if jsonb_array_length(input->'collegeIds') not between 1 and 8 then raise sqlstate 'PT422'; end if;
  perform championship_private.award_id(value) from jsonb_array_elements(input->'collegeIds');
  if domain = 'sports' then
    if jsonb_typeof(input->'evidence') is distinct from 'array' then raise sqlstate 'PT422'; end if;
    if jsonb_array_length(input->'evidence') not between 1 and 100 then raise sqlstate 'PT422'; end if;
    for item in select value from jsonb_array_elements(input->'evidence') loop
      perform championship_private.award_keys(item,array['matchId','revisionNo']);
      perform championship_private.award_id(item->'matchId');
      perform championship_private.award_positive_integer(item->'revisionNo');
    end loop;
  else
    perform championship_private.award_keys(input->'evidence',array['description','sourceRef'],array['sha256']);
    perform championship_private.award_text(input#>'{evidence,description}',1000);
    perform championship_private.award_text(input#>'{evidence,sourceRef}',500);
    if (input->'evidence') ? 'sha256' and (jsonb_typeof(input#>'{evidence,sha256}') is distinct from 'string'
      or input#>>'{evidence,sha256}' !~ '^[0-9a-f]{64}$') then raise sqlstate 'PT422'; end if;
  end if;
end $$;

create function championship_private.calculate_award(c championship_private.award_candidates,
  scope championship_private.award_scopes) returns jsonb
language plpgsql set search_path = '' as $$
declare
  rule championship_private.rule_releases;
  source_comp championship_private.award_competitions;
  policy championship_private.scope_publication_policy;
  demo boolean;
  recipients uuid[];
  requested_matches uuid[];
  fixture public.matches;
  head public.match_results;
  evidence jsonb;
  place integer;
  recipient_count integer;
  last_place integer;
  scheduled_count integer;
  occupied_points numeric;
  amount numeric(18,6);
begin
  perform championship_private.award_outcome_shape(c.outcome,scope.domain);
  select * into source_comp from championship_private.award_competitions where id=scope.competition_id;
  select is_demo into demo from public.seasons where id=scope.season_id for share;
  select * into policy from championship_private.scope_publication_policy where scope_id=scope.id for share;
  if not found or (not demo and (policy.authorization_ref is null or policy.reviewer_policy <> 'independent'))
    or ((scope.domain = 'academic') <> (policy.basis = 'academic'))
    or (scope.domain = 'academic' and not demo and policy.academic_standard_ref is null)
    then raise sqlstate 'PT409'; end if;
  select * into rule from championship_private.rule_releases where id=scope.rule_release_id for share;
  if rule.status <> 'active' or rule.approval_ref is null or source_comp.eligibility <> 'eligible'
    or source_comp.outcome_status <> 'completed' then raise sqlstate 'PT409'; end if;
  select array_agg(championship_private.award_id(value) order by championship_private.award_id(value)) into recipients
    from jsonb_array_elements(c.outcome->'collegeIds');
  recipient_count := cardinality(recipients);
  place := championship_private.award_positive_integer(c.outcome->'placement');
  if place > 8 or recipient_count > rule.max_tie_size
    or (select count(distinct id) from unnest(recipients) ids(id)) <> recipient_count then raise sqlstate 'PT422'; end if;
  last_place := place + recipient_count - 1;
  perform 1 from championship_private.award_eligibility e where e.scope_id=scope.id and e.college_id=any(recipients)
    order by e.college_id for share;
  if (select count(*) from championship_private.award_eligibility e join public.colleges col on col.id=e.college_id
      where e.scope_id=scope.id and e.college_id=any(recipients) and e.status='eligible' and col.is_demo=demo) <> recipient_count
    then raise sqlstate 'PT422'; end if;
  perform 1 from championship_private.award_slots s where s.scope_id=scope.id and s.placement between place and last_place
    order by s.placement for share;
  select count(*),sum(v.points),round(avg(v.points),6) into scheduled_count,occupied_points,amount
    from championship_private.award_slots s join championship_private.placement_values v using (rule_release_id,placement)
    where s.scope_id=scope.id and s.placement between place and last_place;
  if scheduled_count <> recipient_count then raise sqlstate 'PT422'; end if;
  if exists (select 1 from championship_private.occupied_positions p where p.scope_id=scope.id
      and p.released_batch_id is null and p.placement between place and last_place
      and p.group_id is distinct from c.replaces_group_id) then raise sqlstate 'PT409'; end if;

  if scope.domain = 'sports' then
    if not exists (select 1 from public.competitions e where e.id=source_comp.sports_edition_id
        and e.season_id=scope.season_id and e.status='published' and e.is_demo=demo) then raise sqlstate 'PT409'; end if;
    select array_agg((value->>'matchId')::uuid order by (value->>'matchId')::uuid) into requested_matches
      from jsonb_array_elements(c.outcome->'evidence');
    if requested_matches is distinct from (select array_agg(distinct id order by id) from unnest(policy.required_match_ids) ids(id))
      or cardinality(policy.required_match_ids) <> cardinality(requested_matches) then raise sqlstate 'PT422'; end if;
    for evidence in select value from jsonb_array_elements(c.outcome->'evidence') order by (value->>'matchId')::uuid loop
      select * into fixture from public.matches where id=(evidence->>'matchId')::uuid
        and competition_id=source_comp.sports_edition_id for update;
      if not found or fixture.is_demo is distinct from demo
        or (scope.competition_sport_id is not null and fixture.competition_sport_id <> scope.competition_sport_id)
        then raise sqlstate 'PT422'; end if;
      select * into head from public.match_results where match_id=fixture.id for update;
      if fixture.status <> 'completed' or fixture.visibility <> 'published' or head.visible_kind is distinct from 'published'
        or head.visible_revision_no is distinct from (evidence->>'revisionNo')::integer then raise sqlstate 'PT409'; end if;
    end loop;
    if exists (select 1 from unnest(recipients) ids(id) where not exists (select 1 from public.matches m
        where m.id=any(requested_matches) and ids.id in (m.home_college_id,m.away_college_id))) then raise sqlstate 'PT422'; end if;
  end if;

  return jsonb_build_object('ruleReleaseId',rule.id,'ruleVersion',rule.version,'placement',place,
    'occupiedPositions',(select jsonb_agg(p order by p) from generate_series(place,last_place) p),
    'credits',(select jsonb_agg(jsonb_build_object('collegeId',id,'points',amount::text) order by id) from unnest(recipients) ids(id)),
    'occupiedPoints',occupied_points::text,'roundingResidual',(occupied_points - amount * recipient_count)::text,
    'contributesToOverall',rule.contributes_to_overall,'isDemo',demo,
    'policyFingerprint',championship_private.award_hash(to_jsonb(policy)));
end $$;

-- Returns the version before reversal (1), or the next version (2) from immutable release history.
create function championship_private.check_award_group(scope_id uuid, group_id uuid, expected_version integer) returns void
language plpgsql set search_path = '' as $$
declare released boolean;
begin
  perform 1 from championship_private.outcome_groups g where g.id=group_id and g.scope_id=check_award_group.scope_id for update;
  if not found then raise sqlstate 'PT404'; end if;
  select bool_or(p.released_batch_id is not null) into released from championship_private.occupied_positions p where p.group_id=check_award_group.group_id;
  if expected_version <> 1 or released is distinct from false then raise sqlstate 'PT409'; end if;
end $$;

create function championship_private.reverse_award_group(target uuid, batch uuid) returns uuid[]
language plpgsql set search_path = '' as $$
declare ids uuid[];
begin
  with entries as (
    insert into championship_private.award_ledger(batch_id,group_id,scope_id,rule_release_id,college_id,kind,points,original_entry_id)
    select batch,l.group_id,l.scope_id,l.rule_release_id,l.college_id,'reversal',-l.points,l.id
    from championship_private.award_ledger l where l.group_id=target and l.kind='credit' order by l.college_id returning id
  ) select array_agg(id order by id) into ids from entries;
  update championship_private.occupied_positions set released_batch_id=batch where group_id=target;
  return ids;
end $$;

create function championship_private.insert_award_outcome(c championship_private.award_candidates,
  scope championship_private.award_scopes, calc jsonb, batch uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare gid uuid := gen_random_uuid(); ids uuid[];
begin
  insert into championship_private.outcome_groups(id,scope_id,rule_release_id,placement,recipient_count,batch_id,
    replaces_group_id,created_by,created_at,reviewed_by,reviewed_at)
  values(gid,scope.id,scope.rule_release_id,(calc->>'placement')::integer,jsonb_array_length(calc->'credits'),batch,
    c.replaces_group_id,c.created_by,c.created_at,c.reviewed_by,c.reviewed_at);
  insert into championship_private.occupied_positions(group_id,scope_id,placement)
    select gid,scope.id,value::smallint from jsonb_array_elements_text(calc->'occupiedPositions');
  insert into championship_private.award_recipients(group_id,scope_id,college_id)
    select gid,scope.id,(value->>'collegeId')::uuid from jsonb_array_elements(calc->'credits');
  if scope.domain='sports' then
    insert into championship_private.match_evidence(group_id,match_id,revision_no)
      select gid,(value->>'matchId')::uuid,(value->>'revisionNo')::integer from jsonb_array_elements(c.outcome->'evidence');
  else
    insert into championship_private.academic_evidence(group_id,description,source_ref,integrity_sha256)
      values(gid,btrim(c.outcome#>>'{evidence,description}'),btrim(c.outcome#>>'{evidence,sourceRef}'),c.outcome#>>'{evidence,sha256}');
  end if;
  with entries as (
    insert into championship_private.award_ledger(batch_id,group_id,scope_id,rule_release_id,college_id,kind,points)
    select batch,gid,scope.id,scope.rule_release_id,(value->>'collegeId')::uuid,'credit',(value->>'points')::numeric
      from jsonb_array_elements(calc->'credits') returning id
  ) select array_agg(id order by id) into ids from entries;
  update championship_private.outcome_groups set sealed_at=clock_timestamp() where id=gid;
  return jsonb_build_object('groupId',gid,'groupVersion',1,'creditIds',ids);
end $$;

create function championship_private.write_award(action text, request uuid, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  actor uuid := championship_private.award_admin();
  fingerprint text;
  prior public.admin_audit_log;
  scope championship_private.award_scopes;
  c championship_private.award_candidates;
  policy championship_private.scope_publication_policy;
  target uuid;
  target_scope uuid;
  original_group uuid;
  expected integer;
  reason text;
  decision text;
  calculation jsonb;
  approval_hash text;
  batch uuid;
  audit_id uuid;
  reversed uuid[];
  reply jsonb;
  changes jsonb;
begin
  if request is null or jsonb_typeof(input) is distinct from 'object' then raise sqlstate 'PT422'; end if;
  fingerprint := championship_private.award_hash(input);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || action || ':' || request::text,0));
  select * into prior from public.admin_audit_log a where a.actor_id=actor and a.action=write_award.action and a.request_id=request;
  if found then
    if prior.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return prior.response_snapshot;
  end if;

  case action
    when 'create_championship_award_draft' then
      perform championship_private.award_keys(input,array['scopeId','outcome'],array['replacesGroupId']);
      target_scope := championship_private.award_id(input->'scopeId');
      if input ? 'replacesGroupId' then original_group := championship_private.award_id(input->'replacesGroupId'); end if;
    when 'reverse_championship_award' then
      perform championship_private.award_keys(input,array['groupId','expectedGroupVersion','reason']);
      original_group := championship_private.award_id(input->'groupId');
      select scope_id into target_scope from championship_private.outcome_groups where id=original_group;
      if not found then raise sqlstate 'PT404'; end if;
      reason := championship_private.award_text(input->'reason',500);
    else
      case action
        when 'update_championship_award_draft' then
          perform championship_private.award_keys(input,array['id','expectedVersion','outcome']);
        when 'review_championship_award_outcome' then
          perform championship_private.award_keys(input,array['id','expectedVersion','decision','reason']);
          decision := championship_private.award_text(input->'decision',10);
          if decision not in ('approve','reject') then raise sqlstate 'PT422'; end if;
          reason := championship_private.award_text(input->'reason',500);
        when 'submit_championship_award_draft', 'publish_championship_award' then
          perform championship_private.award_keys(input,array['id','expectedVersion']);
        when 'replace_championship_award' then
          perform championship_private.award_keys(input,array['id','expectedVersion','expectedGroupVersion','reason']);
          reason := championship_private.award_text(input->'reason',500);
        else raise sqlstate 'PT422';
      end case;
      target := championship_private.award_id(input->'id');
      expected := championship_private.award_positive_integer(input->'expectedVersion');
      select scope_id into target_scope from championship_private.award_candidates where id=target;
      if not found then raise sqlstate 'PT404'; end if;
  end case;

  scope := championship_private.lock_award_scope(target_scope);
  if target is not null then
    select * into strict c from championship_private.award_candidates where id=target for update;
    if c.version <> expected then raise sqlstate 'PT409'; end if;
  end if;
  case action
    when 'create_championship_award_draft' then
      if original_group is not null then perform championship_private.check_award_group(scope.id,original_group,1); end if;
      insert into championship_private.award_candidates(scope_id,purpose,replaces_group_id,outcome,created_by)
        values(scope.id,case when original_group is null then 'initial' else 'replacement' end,original_group,input->'outcome',actor)
        returning * into c;
      calculation := championship_private.calculate_award(c,scope);
    when 'update_championship_award_draft' then
      if c.state not in ('draft','rejected','approved') then raise sqlstate 'PT409'; end if;
      update championship_private.award_candidates set outcome=input->'outcome',state='draft',version=version+1,
        reviewed_by=null,reviewed_at=null,approved_fingerprint=null,updated_at=statement_timestamp()
        where id=c.id returning * into c;
      calculation := championship_private.calculate_award(c,scope);
    when 'submit_championship_award_draft' then
      if c.state <> 'draft' then raise sqlstate 'PT409'; end if;
      calculation := championship_private.calculate_award(c,scope);
      update championship_private.award_candidates set state='inReview',version=version+1,updated_at=statement_timestamp()
        where id=c.id returning * into c;
    when 'review_championship_award_outcome' then
      if c.state <> 'inReview' then raise sqlstate 'PT409'; end if;
      if decision='approve' then
        calculation := championship_private.calculate_award(c,scope);
        select * into strict policy from championship_private.scope_publication_policy where scope_id=scope.id;
        if policy.reviewer_policy='independent' and actor=c.created_by then raise sqlstate 'PT403'; end if;
        approval_hash := championship_private.award_hash(jsonb_build_array(c.outcome,calculation,c.version+1));
      end if;
      update championship_private.award_candidates set state=case when decision='approve' then 'approved' else 'rejected' end,
        version=version+1,reviewed_by=actor,reviewed_at=statement_timestamp(),approved_fingerprint=approval_hash,
        updated_at=statement_timestamp() where id=c.id returning * into c;
    else
      if action <> 'reverse_championship_award' then
        if c.state <> 'approved' or (c.purpose='replacement') <> (action='replace_championship_award')
          then raise sqlstate 'PT409'; end if;
        calculation := championship_private.calculate_award(c,scope);
        if c.approved_fingerprint is distinct from championship_private.award_hash(jsonb_build_array(c.outcome,calculation,c.version))
          then raise sqlstate 'PT409'; end if;
        select * into strict policy from championship_private.scope_publication_policy where scope_id=scope.id;
        if policy.reviewer_policy='independent' and c.reviewed_by in (actor,c.created_by) then raise sqlstate 'PT403'; end if;
        original_group := c.replaces_group_id;
      end if;
      if original_group is not null then
        perform championship_private.check_award_group(scope.id,original_group,
          championship_private.award_positive_integer(input->'expectedGroupVersion'));
        if action='replace_championship_award' and not exists (
          select 1 from championship_private.occupied_positions p where p.group_id=original_group
            and p.placement=(calculation->>'placement')::integer and p.released_batch_id is null
        ) then raise sqlstate 'PT422'; end if;
      end if;
      batch := gen_random_uuid();
      -- The foundation requires the audited request and batch to share a transaction.
      insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes)
      values(actor,write_award.action,'championship_award_batch',batch,request,fingerprint,
        jsonb_build_object('candidateId',c.id,'priorGroupId',original_group,'reason',reason,'calculation',calculation)) returning id into audit_id;
      insert into championship_private.publication_batches(id,scope_id,request_id,publication_audit_id,published_by)
        values(batch,scope.id,request,audit_id,actor);
      if original_group is not null then reversed := championship_private.reverse_award_group(original_group,batch); end if;
      reply := jsonb_build_object('batchId',batch,'scopeId',scope.id,'reversedGroupId',original_group,
        'reversedEntryIds',coalesce(reversed,'{}'::uuid[]),'calculation',calculation - 'policyFingerprint');
      if action <> 'reverse_championship_award' then
        reply := reply || championship_private.insert_award_outcome(c,scope,calculation,batch);
        update championship_private.award_candidates set state='published',version=version+1,
          published_group_id=(reply->>'groupId')::uuid,updated_at=statement_timestamp() where id=c.id returning * into c;
        reply := reply || jsonb_build_object('candidateId',c.id,'candidateVersion',c.version);
      end if;
      update public.admin_audit_log set response_snapshot=reply where id=audit_id;
      return reply;
  end case;

  reply := championship_private.award_candidate_record(c) || jsonb_build_object('calculation',calculation - 'policyFingerprint');
  changes := jsonb_build_object('version',c.version,'state',c.state,'reason',reason,'outcome',c.outcome,'calculation',calculation);
  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes,response_snapshot)
    values(actor,write_award.action,'championship_award_candidate',c.id,request,fingerprint,changes,reply);
  return reply;
exception when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
  when unique_violation then raise sqlstate 'PT409';
end $$;

-- Extend the foundation receipt trigger to recognize the two separate audited commands.
create or replace function championship_private.guard_batch() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform championship_private.require_current_admin(new.published_by);
  if not exists (select 1 from public.admin_audit_log a where a.id = new.publication_audit_id
      and (a.actor_id,a.request_id,a.entity_type,a.entity_id) =
        (new.published_by,new.request_id,'championship_award_batch',new.id)
      and a.action in ('publish_championship_award','reconcile_championship_award',
        'reverse_championship_award','replace_championship_award')) then raise sqlstate 'PT422'; end if;
  new.published_at := statement_timestamp();
  new.write_transaction := pg_catalog.pg_current_xact_id();
  return new;
end $$;

create function public.create_championship_award_draft(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('create_championship_award_draft',p_request_id,p_input);
$$;
create function public.update_championship_award_draft(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('update_championship_award_draft',p_request_id,p_input);
$$;
create function public.submit_championship_award_draft(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('submit_championship_award_draft',p_request_id,p_input);
$$;
create function public.review_championship_award_outcome(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('review_championship_award_outcome',p_request_id,p_input);
$$;
create function public.publish_championship_award(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('publish_championship_award',p_request_id,p_input);
$$;
create function public.reverse_championship_award(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('reverse_championship_award',p_request_id,p_input);
$$;
create function public.replace_championship_award(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select championship_private.write_award('replace_championship_award',p_request_id,p_input);
$$;

create function public.read_championship_award_candidate(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare candidate championship_private.award_candidates;
begin
  perform championship_private.award_admin();
  if p_id is null then raise sqlstate 'PT422'; end if;
  select * into candidate from championship_private.award_candidates where id=p_id;
  if not found then raise sqlstate 'PT404'; end if;
  return championship_private.award_candidate_record(candidate);
end $$;

create function public.calculate_championship_award(p_filters jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c championship_private.award_candidates; scope championship_private.award_scopes;
begin
  perform championship_private.award_admin();
  perform championship_private.award_keys(p_filters,array['scopeId','outcome'],array['replacesGroupId']);
  scope := championship_private.lock_award_scope(championship_private.award_id(p_filters->'scopeId'));
  c.outcome := p_filters->'outcome';
  if p_filters ? 'replacesGroupId' then
    c.replaces_group_id := championship_private.award_id(p_filters->'replacesGroupId');
    perform championship_private.check_award_group(scope.id,c.replaces_group_id,1);
  end if;
  return championship_private.calculate_award(c,scope) - 'policyFingerprint';
end $$;

create function public.list_championship_award_candidates(p_filters jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare scope uuid; state_filter text; after_id uuid; page_size integer := 25;
begin
  perform championship_private.award_admin();
  perform championship_private.award_keys(p_filters,array['scopeId'],array['state','afterId','limit']);
  scope := championship_private.award_id(p_filters->'scopeId');
  if not exists (select 1 from championship_private.award_scopes where id=scope) then raise sqlstate 'PT404'; end if;
  if p_filters ? 'afterId' then after_id := championship_private.award_id(p_filters->'afterId'); end if;
  if p_filters ? 'limit' then page_size := championship_private.award_positive_integer(p_filters->'limit'); end if;
  if p_filters ? 'state' then state_filter := championship_private.award_text(p_filters->'state',12); end if;
  if page_size > 100 or state_filter not in ('draft','inReview','approved','rejected','published') then raise sqlstate 'PT422'; end if;
  return (with matched as materialized (
    select c.id,c as candidate from championship_private.award_candidates c where c.scope_id=scope
      and (after_id is null or c.id > after_id) and (state_filter is null or c.state=state_filter)
    order by c.id limit page_size+1
  ), page as (select * from matched order by id limit page_size)
  select jsonb_build_object('items',coalesce(jsonb_agg(championship_private.award_candidate_record(page.candidate) order by id),'[]'),
    'nextAfterId',case when (select count(*) from matched)>page_size then (array_agg(id order by id desc))[1] end) from page);
end $$;

do $$
declare api_role text;
declare item record;
begin
  revoke all on all functions in schema championship_private from public, anon, authenticated, service_role;
  for item in select p.oid::regprocedure as routine from pg_catalog.pg_proc p
    where p.pronamespace='public'::regnamespace and p.proname in (
      'create_championship_award_draft','update_championship_award_draft','submit_championship_award_draft',
      'review_championship_award_outcome','publish_championship_award','reverse_championship_award','replace_championship_award',
      'read_championship_award_candidate','calculate_championship_award','list_championship_award_candidates') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role',item.routine);
    execute format('grant execute on function %s to authenticated',item.routine);
    if has_function_privilege('anon',item.routine,'execute') or has_function_privilege('service_role',item.routine,'execute')
      then raise exception 'Unexpected award entry-point grant on %',item.routine; end if;
  end loop;
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(api_role,'championship_private','usage,create') then raise exception 'Unexpected award schema grant'; end if;
    for item in select c.oid::regclass as relation from pg_catalog.pg_class c
      where c.relnamespace='championship_private'::regnamespace and c.relkind='r' loop
      if has_table_privilege(api_role,item.relation,'select,insert,update,delete,truncate,references,trigger') or
        has_any_column_privilege(api_role,item.relation,'select,insert,update,references')
        then raise exception 'Unexpected award table grant on % for %',item.relation,api_role; end if;
    end loop;
    for item in select p.oid::regprocedure as routine from pg_catalog.pg_proc p
      where p.pronamespace='championship_private'::regnamespace loop
      if has_function_privilege(api_role,item.routine,'execute')
        then raise exception 'Unexpected award helper grant on % for %',item.routine,api_role; end if;
    end loop;
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
