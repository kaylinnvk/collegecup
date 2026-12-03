begin;

create schema championship_private;
revoke all on schema championship_private from public, anon, authenticated, service_role;

create table championship_private.rule_releases (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons on delete restrict,
  domain text not null check (domain in ('sports','academic')),
  rule_key text not null check (rule_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(rule_key) <= 64),
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft','approved','active','retired')),
  tie_policy text not null default 'average_occupied' check (tie_policy = 'average_occupied'),
  max_tie_size smallint not null check (max_tie_size between 1 and 8),
  point_scale smallint not null default 6 check (point_scale = 6),
  contributes_to_overall boolean not null,
  approval_ref text check (approval_ref ~ '[^[:space:]]' and length(approval_ref) <= 300),
  approved_by uuid references public.profiles on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default statement_timestamp(),
  unique (season_id, domain, rule_key, version),
  unique (id, season_id, domain),
  check ((status = 'draft' and approval_ref is null and approved_by is null and approved_at is null)
    or (status <> 'draft' and approval_ref is not null and approved_by is not null
      and approved_at is not null and approved_at >= created_at))
);
create unique index award_rule_one_active on championship_private.rule_releases(season_id, domain, rule_key)
where status = 'active';

create table championship_private.placement_values (
  rule_release_id uuid not null references championship_private.rule_releases on delete restrict,
  placement smallint not null check (placement between 1 and 8),
  points numeric(18,6) not null check (points >= 0 and points <> 'NaN'::numeric),
  primary key (rule_release_id, placement)
);

-- Sports editions require a sport slot in their publication lifecycle. A private academic
-- competition identity avoids inventing a sport or weakening the existing edition contract.
create table championship_private.award_competitions (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons on delete restrict,
  domain text not null check (domain in ('sports','academic')),
  sports_edition_id uuid,
  academic_key text check (academic_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(academic_key) <= 64),
  academic_title text check (academic_title ~ '[^[:space:]]' and length(academic_title) <= 300),
  eligibility text not null check (eligibility in ('eligible','ineligible','pending')),
  outcome_status text not null check (outcome_status in
    ('pending','completed','cancelled','disqualified','forfeited','incomplete')),
  unique (sports_edition_id),
  unique (season_id, academic_key),
  unique (id, season_id, domain),
  foreign key (sports_edition_id, season_id) references public.competitions(id, season_id) on delete restrict,
  check ((domain = 'sports' and sports_edition_id is not null and academic_key is null and academic_title is null)
    or (domain = 'academic' and sports_edition_id is null and academic_key is not null and academic_title is not null))
);

create table championship_private.award_scopes (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null,
  season_id uuid not null,
  domain text not null,
  rule_release_id uuid not null,
  competition_sport_id uuid references public.competition_sports on delete restrict,
  category_key text not null check (category_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(category_key) <= 64),
  unique (id, rule_release_id),
  foreign key (competition_id, season_id, domain)
    references championship_private.award_competitions(id, season_id, domain) on delete restrict,
  foreign key (rule_release_id, season_id, domain)
    references championship_private.rule_releases(id, season_id, domain) on delete restrict,
  check (domain = 'sports' or competition_sport_id is null)
);
create unique index award_scope_edition_category on championship_private.award_scopes(competition_id, category_key)
where competition_sport_id is null;
create unique index award_scope_division_category on championship_private.award_scopes
  (competition_id, competition_sport_id, category_key) where competition_sport_id is not null;
create index award_scopes_season_domain on championship_private.award_scopes(season_id, domain, competition_sport_id);

create table championship_private.award_eligibility (
  scope_id uuid not null references championship_private.award_scopes on delete restrict,
  college_id uuid not null references public.colleges on delete restrict,
  status text not null check (status in ('eligible','ineligible','pending','disqualified')),
  primary key (scope_id, college_id)
);

create table championship_private.award_slots (
  scope_id uuid not null,
  rule_release_id uuid not null,
  placement smallint not null,
  primary key (scope_id, placement),
  foreign key (scope_id, rule_release_id) references championship_private.award_scopes(id, rule_release_id) on delete restrict,
  foreign key (rule_release_id, placement) references championship_private.placement_values on delete restrict
);

create table championship_private.publication_batches (
  id uuid primary key default gen_random_uuid(),
  scope_id uuid not null references championship_private.award_scopes on delete restrict,
  request_id uuid not null,
  publication_audit_id uuid not null unique references public.admin_audit_log on delete restrict,
  published_by uuid not null references public.profiles on delete restrict,
  published_at timestamptz not null default statement_timestamp(),
  write_transaction xid8 not null,
  unique (id, scope_id),
  unique (published_by, request_id)
);

create table championship_private.outcome_groups (
  id uuid primary key default gen_random_uuid(),
  scope_id uuid not null,
  rule_release_id uuid not null,
  placement smallint not null,
  recipient_count smallint not null check (recipient_count between 1 and 8),
  batch_id uuid not null,
  replaces_group_id uuid,
  created_by uuid not null references public.profiles on delete restrict,
  created_at timestamptz not null,
  reviewed_by uuid not null references public.profiles on delete restrict,
  reviewed_at timestamptz not null,
  sealed_at timestamptz,
  unique (id, scope_id),
  unique (id, scope_id, rule_release_id),
  foreign key (scope_id, rule_release_id) references championship_private.award_scopes(id, rule_release_id) on delete restrict,
  foreign key (scope_id, placement) references championship_private.award_slots on delete restrict,
  foreign key (batch_id, scope_id) references championship_private.publication_batches(id, scope_id) on delete restrict,
  foreign key (replaces_group_id, scope_id) references championship_private.outcome_groups(id, scope_id) on delete restrict,
  check (reviewed_at >= created_at),
  check (sealed_at >= reviewed_at),
  check (replaces_group_id <> id)
);
create unique index award_group_one_replacement on championship_private.outcome_groups(replaces_group_id)
where replaces_group_id is not null;

create table championship_private.occupied_positions (
  group_id uuid not null,
  scope_id uuid not null,
  placement smallint not null,
  released_batch_id uuid,
  primary key (group_id, placement),
  foreign key (group_id, scope_id) references championship_private.outcome_groups(id, scope_id) on delete restrict,
  foreign key (scope_id, placement) references championship_private.award_slots on delete restrict,
  foreign key (released_batch_id, scope_id) references championship_private.publication_batches(id, scope_id) on delete restrict
);
create unique index award_active_position on championship_private.occupied_positions(scope_id, placement)
where released_batch_id is null;

create table championship_private.award_recipients (
  group_id uuid not null,
  scope_id uuid not null,
  college_id uuid not null,
  primary key (group_id, college_id),
  foreign key (group_id, scope_id) references championship_private.outcome_groups(id, scope_id) on delete restrict,
  foreign key (scope_id, college_id) references championship_private.award_eligibility on delete restrict
);
create index award_recipients_college on championship_private.award_recipients(college_id, group_id);

create table championship_private.match_evidence (
  group_id uuid not null references championship_private.outcome_groups on delete restrict,
  match_id uuid not null,
  revision_no integer not null,
  kind public.result_revision_kind generated always as ('published'::public.result_revision_kind) stored,
  primary key (group_id, match_id),
  foreign key (match_id, revision_no, kind) references public.match_result_revisions(match_id, revision_no, kind) on delete restrict
);
create index award_match_evidence_revision on championship_private.match_evidence(match_id, revision_no);

-- The immutable group and recipients record the reviewed placement, college and version.
create table championship_private.academic_evidence (
  group_id uuid primary key references championship_private.outcome_groups on delete restrict,
  description text not null check (description ~ '[^[:space:]]' and length(description) <= 1000),
  source_ref text not null check (source_ref ~ '[^[:space:]]' and length(source_ref) <= 500)
);

create table championship_private.award_ledger (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  group_id uuid not null,
  scope_id uuid not null,
  rule_release_id uuid not null,
  college_id uuid not null,
  kind text not null check (kind in ('credit','reversal')),
  points numeric(18,6) not null check (points <> 'NaN'::numeric),
  original_entry_id uuid references championship_private.award_ledger on delete restrict,
  foreign key (batch_id, scope_id) references championship_private.publication_batches(id, scope_id) on delete restrict,
  foreign key (group_id, scope_id, rule_release_id)
    references championship_private.outcome_groups(id, scope_id, rule_release_id) on delete restrict,
  foreign key (group_id, college_id) references championship_private.award_recipients on delete restrict,
  check ((kind = 'credit' and points >= 0 and original_entry_id is null)
    or (kind = 'reversal' and points <= 0 and original_entry_id is not null))
);
create unique index award_one_college_credit on championship_private.award_ledger(group_id, college_id) where kind = 'credit';
create unique index award_one_full_reversal on championship_private.award_ledger(original_entry_id) where kind = 'reversal';
create index award_ledger_scope_college on championship_private.award_ledger(scope_id, college_id);

create function championship_private.require_current_admin(p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock_shared(981162,1);
  if p_actor is null or p_actor is distinct from auth.uid() or not public.is_admin() then
    raise sqlstate 'PT403';
  end if;
end $$;

create function championship_private.reject_history_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PT409';
end $$;

create function championship_private.guard_rule_release() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise sqlstate 'PT409'; end if;
    return new;
  end if;
  if (to_jsonb(new) - array['status','approval_ref','approved_by','approved_at'])
      is distinct from (to_jsonb(old) - array['status','approval_ref','approved_by','approved_at']) then
    raise sqlstate 'PT409';
  end if;
  if old.status = 'draft' and new.status = 'approved' then
    perform championship_private.require_current_admin(new.approved_by);
    if exists (select 1 from pg_catalog.generate_series(1,greatest(new.max_tie_size::integer,
        (select max(v.placement)::integer from championship_private.placement_values v where v.rule_release_id = old.id))) position
        where not exists (select 1 from championship_private.placement_values v
          where v.rule_release_id = old.id and v.placement = position)) then
      raise sqlstate 'PT422';
    end if;
    new.approved_at := statement_timestamp();
  elsif (old.status,new.status) in (('approved','active'),('active','retired'))
      and (new.approval_ref,new.approved_by,new.approved_at) is not distinct from
        (old.approval_ref,old.approved_by,old.approved_at) then
    perform championship_private.require_current_admin(auth.uid());
  else
    raise sqlstate 'PT409';
  end if;
  return new;
end $$;
create trigger award_rule_transition before insert or update on championship_private.rule_releases
for each row execute function championship_private.guard_rule_release();
create trigger award_rule_no_delete before delete on championship_private.rule_releases
for each row execute function championship_private.reject_history_edit();

create function championship_private.guard_placement_value() returns trigger
language plpgsql set search_path = '' as $$
declare release_id uuid;
begin
  release_id := case when tg_op = 'DELETE' then old.rule_release_id else new.rule_release_id end;
  if tg_op = 'UPDATE' and new.rule_release_id <> old.rule_release_id then raise sqlstate 'PT409'; end if;
  if not exists (select 1 from championship_private.rule_releases r
      where r.id = release_id and status = 'draft' for update) then
    raise sqlstate 'PT409';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger award_placement_guard before insert or update or delete on championship_private.placement_values
for each row execute function championship_private.guard_placement_value();

create function championship_private.guard_scope() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.competition_sport_id is not null and not exists (
      select 1 from public.competition_sports s join championship_private.award_competitions c
        on c.sports_edition_id = s.competition_id
      where c.id = new.competition_id and s.id = new.competition_sport_id) then
    raise sqlstate 'PT422';
  end if;
  return new;
end $$;
create trigger award_scope_validate before insert on championship_private.award_scopes
for each row execute function championship_private.guard_scope();

create function championship_private.guard_competition_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (to_jsonb(new) - array['eligibility','outcome_status']) is distinct from
      (to_jsonb(old) - array['eligibility','outcome_status']) then
    raise sqlstate 'PT409';
  end if;
  return new;
end $$;
create trigger award_competition_identity before update on championship_private.award_competitions
for each row execute function championship_private.guard_competition_identity();

create function championship_private.guard_batch() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform championship_private.require_current_admin(new.published_by);
  if not exists (select 1 from public.admin_audit_log a where a.id = new.publication_audit_id
      and (a.actor_id,a.request_id,a.entity_type,a.entity_id) =
        (new.published_by,new.request_id,'championship_award_batch',new.id)
      and a.action in ('publish_championship_award','reconcile_championship_award')) then
    raise sqlstate 'PT422';
  end if;
  new.published_at := statement_timestamp();
  new.write_transaction := pg_catalog.pg_current_xact_id();
  return new;
end $$;
create trigger award_batch_validate before insert on championship_private.publication_batches
for each row execute function championship_private.guard_batch();

create function championship_private.guard_outcome() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.sealed_at is not null then raise sqlstate 'PT409'; end if;
    if not exists (select 1 from championship_private.publication_batches b where b.id = new.batch_id
      and b.write_transaction = pg_catalog.pg_current_xact_id()) then raise sqlstate 'PT409'; end if;
    if exists (select 1 from (values (new.created_by),(new.reviewed_by)) actor(id)
      where not exists (select 1 from public.profiles p where p.id = actor.id and p.role = 'administrator')) then
      raise sqlstate 'PT403';
    end if;
    return new;
  end if;
  if old.sealed_at is not null or new.sealed_at is null or
      (to_jsonb(new) - 'sealed_at') is distinct from (to_jsonb(old) - 'sealed_at') then
    raise sqlstate 'PT409';
  end if;
  new.sealed_at := statement_timestamp();
  return new;
end $$;
create trigger award_group_seal before insert or update on championship_private.outcome_groups
for each row execute function championship_private.guard_outcome();
create trigger award_group_no_delete before delete on championship_private.outcome_groups
for each row execute function championship_private.reject_history_edit();

create function championship_private.guard_group_member() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.released_batch_id is not null or new.released_batch_id is null or
        (to_jsonb(new) - 'released_batch_id') is distinct from (to_jsonb(old) - 'released_batch_id') then
      raise sqlstate 'PT409';
    end if;
    if not exists (select 1 from championship_private.publication_batches b where b.id = new.released_batch_id
      and b.write_transaction = pg_catalog.pg_current_xact_id()) then raise sqlstate 'PT409'; end if;
  else
    if not exists (select 1 from championship_private.outcome_groups g
        where g.id = new.group_id and g.sealed_at is null for update) then
      raise sqlstate 'PT409';
    end if;
    if tg_table_name = 'occupied_positions' and to_jsonb(new)->>'released_batch_id' is not null then
      raise sqlstate 'PT409';
    end if;
    if tg_table_name = 'award_recipients' then
      if not exists (
        select 1 from championship_private.award_eligibility e join championship_private.award_scopes s on s.id = e.scope_id
        join public.seasons y on y.id = s.season_id join public.colleges c on c.id = e.college_id
        where (e.scope_id,e.college_id) = (new.scope_id,new.college_id)
          and e.status = 'eligible' and y.is_demo = c.is_demo for share of e) then
        raise sqlstate 'PT422';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger award_position_guard before insert or update on championship_private.occupied_positions
for each row execute function championship_private.guard_group_member();
create trigger award_recipient_guard before insert on championship_private.award_recipients
for each row execute function championship_private.guard_group_member();
create trigger award_match_evidence_guard before insert on championship_private.match_evidence
for each row execute function championship_private.guard_group_member();
create trigger award_academic_evidence_guard before insert on championship_private.academic_evidence
for each row execute function championship_private.guard_group_member();

create function championship_private.guard_ledger_insert() returns trigger
language plpgsql set search_path = '' as $$
declare original championship_private.award_ledger;
begin
  if not exists (select 1 from championship_private.publication_batches b where b.id = new.batch_id
    and b.write_transaction = pg_catalog.pg_current_xact_id()) then raise sqlstate 'PT409'; end if;
  if new.kind = 'credit' then
    if not exists (select 1 from championship_private.outcome_groups g
      where g.id = new.group_id and g.batch_id = new.batch_id and g.sealed_at is null for update) then
      raise sqlstate 'PT409';
    end if;
  else
    select * into original from championship_private.award_ledger where id = new.original_entry_id;
    if not found or original.kind <> 'credit' or new.points <> -original.points or
        (new.group_id,new.scope_id,new.rule_release_id,new.college_id) is distinct from
          (original.group_id,original.scope_id,original.rule_release_id,original.college_id)
        or new.batch_id = original.batch_id then
      raise sqlstate 'PT422';
    end if;
    perform 1 from championship_private.outcome_groups g where g.id = new.group_id and g.sealed_at is not null for update;
    if not found then raise sqlstate 'PT409'; end if;
  end if;
  return new;
end $$;
create trigger award_ledger_validate before insert on championship_private.award_ledger
for each row execute function championship_private.guard_ledger_insert();

create function championship_private.validate_outcome() returns trigger
language plpgsql set search_path = '' as $$
declare
  outcome championship_private.outcome_groups;
  scope championship_private.award_scopes;
  competition championship_private.award_competitions;
  target uuid;
  expected_points numeric(18,6);
  release_batch uuid;
  n integer;
begin
  if tg_table_name = 'outcome_groups' then target := new.id;
  else target := new.group_id;
  end if;
  select * into strict outcome from championship_private.outcome_groups where id = target;
  select * into strict scope from championship_private.award_scopes where id = outcome.scope_id;
  if outcome.sealed_at is null or (select count(*) from championship_private.award_recipients where group_id = target)
      <> outcome.recipient_count then raise sqlstate 'PT422'; end if;
  if (select count(*) from championship_private.occupied_positions where group_id = target)
      <> outcome.recipient_count or exists (select 1 from championship_private.occupied_positions where group_id = target
      and placement not between outcome.placement and outcome.placement + outcome.recipient_count - 1) then
    raise sqlstate 'PT422';
  end if;
  select count(*), round(avg(v.points),6) into n, expected_points
  from championship_private.occupied_positions p join championship_private.placement_values v
    on (v.rule_release_id,v.placement) = (outcome.rule_release_id,p.placement) where p.group_id = target;
  if n <> outcome.recipient_count or (select count(*) from championship_private.award_ledger
      where group_id = target and kind = 'credit' and points = expected_points) <> outcome.recipient_count then
    raise sqlstate 'PT422';
  end if;

  if tg_table_name = 'outcome_groups' then
    select * into strict competition from championship_private.award_competitions
      where id = scope.competition_id for share;
    if competition.eligibility <> 'eligible' or competition.outcome_status <> 'completed'
      or not exists (select 1 from championship_private.rule_releases r where r.id = outcome.rule_release_id
        and (r.status = 'active' or (r.status = 'retired' and outcome.replaces_group_id is not null))
        and r.max_tie_size >= outcome.recipient_count for share)
      or not exists (select 1 from championship_private.publication_batches b where b.id = outcome.batch_id
        and b.published_at >= outcome.reviewed_at and b.published_at <= outcome.sealed_at) then
      raise sqlstate 'PT422';
    end if;
    if scope.domain = 'sports' then
      if not exists (select 1 from championship_private.match_evidence where group_id = target)
        or exists (select 1 from championship_private.academic_evidence where group_id = target)
        or exists (select 1 from championship_private.match_evidence ev join public.matches m on m.id = ev.match_id
          where ev.group_id = target and (m.competition_id <> competition.sports_edition_id or
            (scope.competition_sport_id is not null and m.competition_sport_id <> scope.competition_sport_id)))
        or exists (select 1 from championship_private.award_recipients r where r.group_id = target and not exists (
          select 1 from championship_private.match_evidence ev join public.matches m on m.id = ev.match_id
          where ev.group_id = target and r.college_id in (m.home_college_id,m.away_college_id))) then
        raise sqlstate 'PT422';
      end if;
    elsif not exists (select 1 from championship_private.academic_evidence where group_id = target)
      or exists (select 1 from championship_private.match_evidence where group_id = target) then
      raise sqlstate 'PT422';
    end if;
    if outcome.replaces_group_id is not null and not exists (
        select 1 from championship_private.occupied_positions p where p.group_id = outcome.replaces_group_id
          and p.placement = outcome.placement and p.released_batch_id = outcome.batch_id) then
      raise sqlstate 'PT422';
    end if;
  end if;

  select p.released_batch_id into release_batch from championship_private.occupied_positions p
  where p.group_id = target and p.released_batch_id is not null limit 1;
  if exists (select 1 from championship_private.occupied_positions p where p.group_id = target
      and p.released_batch_id is distinct from release_batch)
    or (release_batch is null and exists (select 1 from championship_private.award_ledger
      where group_id = target and kind = 'reversal'))
    or (release_batch is not null and (select count(*) from championship_private.award_ledger
      where group_id = target and kind = 'reversal' and batch_id = release_batch) <> outcome.recipient_count) then
    raise sqlstate 'PT422';
  end if;
  return null;
end $$;
create constraint trigger award_group_complete after insert or update on championship_private.outcome_groups
deferrable initially deferred for each row execute function championship_private.validate_outcome();
create constraint trigger award_release_complete after update on championship_private.occupied_positions
deferrable initially deferred for each row execute function championship_private.validate_outcome();
create constraint trigger award_reversal_complete after insert on championship_private.award_ledger
deferrable initially deferred for each row when (new.kind = 'reversal') execute function championship_private.validate_outcome();

do $$
declare item record;
declare api_role text;
begin
  foreach api_role in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(api_role,'championship_private','usage,create') then
      raise exception 'Unexpected effective award schema privilege for %', api_role;
    end if;
  end loop;
  for item in select c.oid::regclass as relation, c.relname as name from pg_catalog.pg_class c
    where c.relnamespace = 'championship_private'::regnamespace and c.relkind = 'r' loop
    execute format('alter table %s enable row level security',item.relation);
    execute format('revoke all on %s from public, anon, authenticated, service_role',item.relation);
    if item.name not in ('rule_releases','placement_values','outcome_groups','occupied_positions','award_competitions','award_eligibility') then
      execute format('create trigger award_history_immutable before update or delete on %s '
        'for each row execute function championship_private.reject_history_edit()',item.relation);
    elsif item.name = 'occupied_positions' then
      execute format('create trigger award_position_no_delete before delete on %s '
        'for each row execute function championship_private.reject_history_edit()',item.relation);
    end if;
    execute format('create trigger award_no_truncate before truncate on %s '
      'for each statement execute function championship_private.reject_history_edit()',item.relation);
    foreach api_role in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(api_role,item.relation,'select,insert,update,delete,truncate,references,trigger')
          or has_any_column_privilege(api_role,item.relation,'select,insert,update,references') then
        raise exception 'Unexpected effective privilege on % for %',item.relation,api_role;
      end if;
    end loop;
  end loop;
  revoke all on all functions in schema championship_private from public, anon, authenticated, service_role;
  for item in select p.oid::regprocedure as routine from pg_catalog.pg_proc p
    where p.pronamespace = 'championship_private'::regnamespace loop
    foreach api_role in array array['anon','authenticated','service_role'] loop
      if has_function_privilege(api_role,item.routine,'execute') then
        raise exception 'Unexpected effective privilege on % for %',item.routine,api_role;
      end if;
    end loop;
  end loop;
end $$;

commit;
