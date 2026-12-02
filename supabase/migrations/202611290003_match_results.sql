begin;

create type public.result_revision_kind as enum ('draft', 'provisional', 'published');

create table public.match_score_profiles (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.sports on delete restrict,
  division_key private.catalog_key not null,
  version integer not null check (version > 0),
  score_format text not null check (score_format = 'integer_pair'),
  units text not null check (char_length(btrim(units)) between 1 and 120),
  min_score integer not null check (min_score >= 0),
  max_score integer not null check (max_score >= min_score),
  allow_ties boolean not null,
  allow_provisional boolean not null default false,
  allow_final boolean not null default false,
  approval_ref text check (char_length(btrim(approval_ref)) between 1 and 300),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (sport_id, division_key, version),
  unique (id, version, sport_id, division_key),
  check (approval_ref is not null or not (is_active or allow_provisional or allow_final))
);
create unique index match_score_profiles_one_active
  on public.match_score_profiles(sport_id, division_key) where is_active;

-- Composite keys bind the pin to the exact slot and the result to the fixture's pin.
alter table public.competition_sports add constraint competition_sports_score_scope
  unique (id, sport_id, division_key);
alter table public.matches add constraint matches_score_scope unique (id, competition_sport_id);

create table public.competition_score_profile_pins (
  competition_sport_id uuid primary key,
  sport_id uuid not null,
  division_key private.catalog_key not null,
  profile_id uuid not null,
  profile_version integer not null,
  pinned_at timestamptz not null default now(),
  foreign key (competition_sport_id, sport_id, division_key)
    references public.competition_sports(id, sport_id, division_key) on delete restrict,
  foreign key (profile_id, profile_version, sport_id, division_key)
    references public.match_score_profiles(id, version, sport_id, division_key) on delete restrict,
  unique (competition_sport_id, profile_id, profile_version)
);
create index competition_score_profile_pins_profile
  on public.competition_score_profile_pins(profile_id, profile_version);

create table public.match_results (
  match_id uuid primary key,
  competition_sport_id uuid not null,
  profile_id uuid not null,
  profile_version integer not null,
  latest_revision_no integer not null check (latest_revision_no > 0),
  visible_revision_no integer,
  visible_kind public.result_revision_kind,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (match_id, competition_sport_id)
    references public.matches(id, competition_sport_id) on delete restrict,
  foreign key (competition_sport_id, profile_id, profile_version)
    references public.competition_score_profile_pins(competition_sport_id, profile_id, profile_version) on delete restrict,
  unique (match_id, profile_id, profile_version),
  check ((visible_revision_no is null) = (visible_kind is null)),
  check (visible_kind in ('provisional','published')),
  check (visible_revision_no between 1 and latest_revision_no),
  check (visible_kind <> 'published' or visible_revision_no = latest_revision_no)
);
create index match_results_slot on public.match_results(competition_sport_id);

create table public.match_result_revisions (
  match_id uuid not null,
  revision_no integer not null check (revision_no > 0),
  previous_revision_no integer generated always as (nullif(revision_no - 1, 0)) stored,
  kind public.result_revision_kind not null,
  home_score integer not null check (home_score >= 0),
  away_score integer not null check (away_score >= 0),
  profile_id uuid not null,
  profile_version integer not null,
  reason text check (char_length(btrim(reason)) between 1 and 300),
  recorded_by uuid not null references public.profiles on delete restrict,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  primary key (match_id, revision_no),
  unique (match_id, revision_no, kind),
  foreign key (match_id, previous_revision_no)
    references public.match_result_revisions(match_id, revision_no) on delete restrict,
  foreign key (match_id, profile_id, profile_version)
    references public.match_results(match_id, profile_id, profile_version) on delete restrict,
  check ((kind = 'published') = (published_at is not null))
);

alter table public.match_results
  add constraint match_results_latest_fk foreign key (match_id, latest_revision_no)
    references public.match_result_revisions(match_id, revision_no) deferrable initially deferred,
  add constraint match_results_visible_fk foreign key (match_id, visible_revision_no, visible_kind)
    references public.match_result_revisions(match_id, revision_no, kind) deferrable initially deferred;

alter table public.match_score_profiles enable row level security;
alter table public.competition_score_profile_pins enable row level security;
alter table public.match_results enable row level security;
alter table public.match_result_revisions enable row level security;
revoke all on public.match_score_profiles, public.competition_score_profile_pins,
  public.match_results, public.match_result_revisions from public, anon, authenticated;

create function private.prevent_result_history_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise sqlstate 'PT409';
end $$;

create trigger match_result_revisions_immutable before update or delete on public.match_result_revisions
  for each row execute function private.prevent_result_history_edit();
create trigger competition_score_profile_pins_immutable before update or delete on public.competition_score_profile_pins
  for each row execute function private.prevent_result_history_edit();

create function private.protect_score_profile_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (to_jsonb(new) - 'is_active') is distinct from (to_jsonb(old) - 'is_active') then
    raise sqlstate 'PT409';
  end if;
  return new;
end $$;

create trigger match_score_profiles_version_immutable before update or delete on public.match_score_profiles
  for each row execute function private.protect_score_profile_version();

create function private.freeze_scored_match_participants() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.home_college_id, new.away_college_id) is distinct from (old.home_college_id, old.away_college_id)
    and exists (select 1 from public.match_results where match_id = old.id) then
    raise sqlstate 'PT409';
  end if;
  return new;
end $$;

create trigger freeze_scored_match_participants before update of home_college_id, away_college_id on public.matches
  for each row execute function private.freeze_scored_match_participants();

create function private.require_match_result_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise sqlstate 'PT401'; end if;
  if not public.is_admin() then raise sqlstate 'PT403'; end if;
end $$;

create function private.match_result_integer(value jsonb) returns integer
language plpgsql immutable set search_path = '' as $$
declare
  n numeric;
begin
  if jsonb_typeof(value) is distinct from 'number' then raise sqlstate 'PT422'; end if;
  n := (value #>> '{}')::numeric;
  if n < 0 or n > 2147483647 or n <> trunc(n) then raise sqlstate 'PT422'; end if;
  return n::integer;
end $$;

create function private.match_result_revision_record(revision public.match_result_revisions)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'revisionNo', revision.revision_no, 'previousRevisionNo', revision.previous_revision_no,
    'kind', revision.kind, 'homeScore', revision.home_score, 'awayScore', revision.away_score,
    'recordedAt', revision.created_at, 'publishedAt', revision.published_at,
    'recordedBy', revision.recorded_by, 'reason', revision.reason,
    'profileId', revision.profile_id, 'profileVersion', revision.profile_version
  );
$$;

create function public.read_match_result(p_match_id uuid, p_scope text default 'public')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  result_record jsonb;
begin
  if p_scope is null or p_scope not in ('public','admin') or p_match_id is null then raise sqlstate 'PT422'; end if;
  if p_scope = 'admin' then perform private.require_match_result_admin(); end if;
  select case when p_scope = 'admin' then
    jsonb_build_object(
      'matchId', h.match_id, 'version', h.latest_revision_no,
      'latest', private.match_result_revision_record(latest), 'visible', projection.data, 'updatedAt', h.updated_at
    )
    else projection.data end into result_record
    from public.match_results h
    join public.matches m on m.id = h.match_id
    join public.competitions e on e.id = m.competition_id
    join public.match_result_revisions latest on (latest.match_id, latest.revision_no) = (h.match_id, h.latest_revision_no)
    left join public.match_result_revisions visible on (visible.match_id, visible.revision_no) = (h.match_id, h.visible_revision_no)
    cross join lateral (
      select case when e.status = 'published' and m.visibility = 'published' and (
        (visible.kind = 'published' and m.status = 'completed') or
        (p_scope = 'admin' and visible.kind = 'provisional' and m.status = 'live')
      ) then jsonb_build_object(
        'matchId', h.match_id, 'revisionNo', visible.revision_no, 'kind', visible.kind,
        'homeScore', visible.home_score, 'awayScore', visible.away_score,
        'recordedAt', visible.created_at, 'isDemo', m.is_demo
      ) end as data
    ) projection
    where h.match_id = p_match_id;
  return result_record;
end $$;

create function public.list_match_result_revisions(
  p_match_id uuid, p_before_revision_no integer default null, p_limit integer default 25
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_match_result_admin();
  if p_match_id is null or p_limit is null or p_limit not between 1 and 100
    or p_before_revision_no <= 0 then raise sqlstate 'PT422'; end if;
  return (select coalesce(jsonb_agg(private.match_result_revision_record(page.revision)
      order by page.revision_no desc), '[]')
    from (select r as revision, r.revision_no from public.match_result_revisions r where r.match_id = p_match_id
      and (p_before_revision_no is null or r.revision_no < p_before_revision_no)
      order by r.revision_no desc limit p_limit) page);
end $$;

create function public.list_match_score_profiles(p_sport_id uuid, p_division_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_match_result_admin();
  if p_sport_id is null or p_division_key is null then raise sqlstate 'PT422'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('is_demo', s.is_demo)
    order by p.version desc), '[]')
    from public.match_score_profiles p join public.sports s on s.id = p.sport_id
    where p.sport_id = p_sport_id and p.division_key = p_division_key);
end $$;

create function private.set_match_score_profile_active(input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  target public.match_score_profiles;
  active_version integer;
  active boolean;
begin
  if input - array['profileId','expectedActiveVersion','isActive'] <> '{}'
    or jsonb_typeof(input->'isActive') is distinct from 'boolean'
    or jsonb_typeof(input->'profileId') is distinct from 'string' then raise sqlstate 'PT422'; end if;
  active := (input->>'isActive')::boolean;
  select * into target from public.match_score_profiles where id = (input->>'profileId')::uuid;
  if not found then raise sqlstate 'PT404'; end if;
  perform 1 from public.sports where id = target.sport_id for update;
  select version into active_version from public.match_score_profiles
    where sport_id = target.sport_id and division_key = target.division_key and is_active;
  if coalesce(active_version,0) <> private.match_result_integer(input->'expectedActiveVersion') then raise sqlstate 'PT409'; end if;
  if active and target.approval_ref is null then raise sqlstate 'PT422'; end if;
  if (active_version is not distinct from target.version) = active then raise sqlstate 'PT409'; end if;
  if active_version is not null then
    update public.match_score_profiles set is_active = false
      where sport_id = target.sport_id and division_key = target.division_key and version = active_version;
  end if;
  if active then
    update public.match_score_profiles set is_active = true where id = target.id;
  end if;
  return jsonb_build_object('profileId', target.id, 'profileVersion', target.version,
    'previousActiveVersion', active_version, 'isActive', active);
end $$;

create function private.append_match_result(action text, input jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare
  fixture_id uuid;
  edition_id uuid;
  edition_status public.publication_status;
  fixture public.matches;
  slot public.competition_sports;
  pin public.competition_score_profile_pins;
  profile public.match_score_profiles;
  head public.match_results;
  pending public.match_result_revisions;
  next_revision integer;
  next_kind public.result_revision_kind;
  next_visible_no integer;
  next_visible_kind public.result_revision_kind;
  home integer;
  away integer;
  reason text;
  recorded_at timestamptz := statement_timestamp();
  fields text[];
begin
  fields := array['matchId','expectedMatchVersion','expectedResultVersion'];
  case action
    when 'save_match_score' then fields := fields || array['kind','homeScore','awayScore'];
    when 'publish_match_result' then fields := fields || array['revisionNo'];
    when 'correct_match_result' then fields := fields || array['homeScore','awayScore','reason'];
    else raise sqlstate 'PT422';
  end case;
  if input - fields <> '{}' or jsonb_typeof(input->'matchId') is distinct from 'string' then raise sqlstate 'PT422'; end if;
  fixture_id := (input->>'matchId')::uuid;
  -- Match the Phase 2 edition-then-fixture lock order.
  select competition_id into edition_id from public.matches where id = fixture_id;
  if not found then raise sqlstate 'PT404'; end if;
  select status into edition_status from public.competitions where id = edition_id for update;
  select * into fixture from public.matches where id = fixture_id for update;
  if not found or fixture.competition_id <> edition_id then raise sqlstate 'PT409'; end if;
  select * into head from public.match_results where match_id = fixture_id for update;
  if fixture.version <> private.match_result_integer(input->'expectedMatchVersion')
    or coalesce(head.latest_revision_no,0) <> private.match_result_integer(input->'expectedResultVersion')
    or edition_status = 'archived' or fixture.visibility = 'archived' then raise sqlstate 'PT409'; end if;
  next_revision := coalesce(head.latest_revision_no,0) + 1;
  next_visible_no := head.visible_revision_no;
  next_visible_kind := head.visible_kind;

  if action = 'save_match_score' then
    if input->>'kind' is null or input->>'kind' not in ('draft','provisional') then raise sqlstate 'PT422'; end if;
    next_kind := (input->>'kind')::public.result_revision_kind;
    if head.visible_kind = 'published' or fixture.status not in ('scheduled','live','completed')
      or (next_kind = 'provisional' and (fixture.status <> 'live' or fixture.visibility <> 'published' or edition_status <> 'published'))
      then raise sqlstate 'PT409'; end if;
  else
    if head.match_id is null or fixture.status <> 'completed' or fixture.visibility <> 'published'
      or edition_status <> 'published' then raise sqlstate 'PT409'; end if;
    next_kind := 'published';
    if action = 'publish_match_result' then
      if head.visible_kind = 'published'
        or head.latest_revision_no <> private.match_result_integer(input->'revisionNo') then raise sqlstate 'PT409'; end if;
      select * into pending from public.match_result_revisions
        where match_id = fixture_id and revision_no = head.latest_revision_no;
      home := pending.home_score;
      away := pending.away_score;
    else
      if head.visible_kind is distinct from 'published' then raise sqlstate 'PT409'; end if;
      reason := btrim(input->>'reason');
      if jsonb_typeof(input->'reason') is distinct from 'string'
        or char_length(reason) not between 1 and 300 then raise sqlstate 'PT422'; end if;
    end if;
  end if;
  if action <> 'publish_match_result' then
    home := private.match_result_integer(input->'homeScore');
    away := private.match_result_integer(input->'awayScore');
  end if;

  select * into slot from public.competition_sports where id = fixture.competition_sport_id for update;
  select * into pin from public.competition_score_profile_pins where competition_sport_id = slot.id;
  if pin.competition_sport_id is null then
    -- The same sport lock serializes a first score with profile activation.
    perform 1 from public.sports where id = slot.sport_id for share;
    select * into profile from public.match_score_profiles
      where sport_id = slot.sport_id and division_key = slot.division_key and is_active;
  else
    select * into profile from public.match_score_profiles where id = pin.profile_id;
  end if;
  if profile.approval_ref is null or profile.score_format <> 'integer_pair'
    or home not between profile.min_score and profile.max_score
    or away not between profile.min_score and profile.max_score or (not profile.allow_ties and home = away)
    or (next_kind = 'provisional' and not profile.allow_provisional)
    or (next_kind = 'published' and not profile.allow_final) then raise sqlstate 'PT422'; end if;

  if pin.competition_sport_id is null then
    insert into public.competition_score_profile_pins(competition_sport_id,sport_id,division_key,profile_id,profile_version)
      values(slot.id,slot.sport_id,slot.division_key,profile.id,profile.version);
  end if;
  if next_kind <> 'draft' then
    next_visible_no := next_revision;
    next_visible_kind := next_kind;
  end if;
  insert into public.match_results(match_id,competition_sport_id,profile_id,profile_version,
      latest_revision_no,visible_revision_no,visible_kind,created_at,updated_at)
    values(fixture_id,slot.id,profile.id,profile.version,next_revision,next_visible_no,next_visible_kind,recorded_at,recorded_at)
    on conflict (match_id) do update set latest_revision_no = excluded.latest_revision_no,
      visible_revision_no = excluded.visible_revision_no, visible_kind = excluded.visible_kind, updated_at = excluded.updated_at;
  insert into public.match_result_revisions(match_id,revision_no,kind,home_score,away_score,profile_id,
      profile_version,reason,recorded_by,created_at,published_at)
    values(fixture_id,next_revision,next_kind,home,away,profile.id,profile.version,reason,auth.uid(),recorded_at,
      case when next_kind = 'published' then recorded_at end);
  return public.read_match_result(fixture_id,'admin');
end $$;

create function private.write_match_result(action text, request uuid, input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  fingerprint text;
  receipt public.admin_audit_log;
  reply jsonb;
  entity text;
  target uuid;
  audit_changes jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock_shared(981162,1);
  perform private.require_match_result_admin();
  if request is null or jsonb_typeof(input) is distinct from 'object' then raise sqlstate 'PT422'; end if;
  fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(input::text,'UTF8')),'hex');
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || action || ':' || request::text,0));
  select * into receipt from public.admin_audit_log
    where actor_id = actor and request_id = request and admin_audit_log.action = write_match_result.action;
  if found then
    if receipt.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return receipt.response_snapshot;
  end if;
  if action = 'set_match_score_profile_active' then
    reply := private.set_match_score_profile_active(input);
    entity := 'match_score_profile';
    target := (reply->>'profileId')::uuid;
    audit_changes := reply;
  else
    reply := private.append_match_result(action,input);
    entity := 'match_result';
    target := (reply->>'matchId')::uuid;
    audit_changes := jsonb_build_object('revisionNo', reply->'version', 'kind', reply#>'{latest,kind}',
      'profileId', reply#>'{latest,profileId}', 'profileVersion', reply#>'{latest,profileVersion}',
      'reason', reply#>'{latest,reason}');
  end if;
  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,
    request_fingerprint,changes,response_snapshot)
    values(actor,action,entity,target,request,fingerprint,audit_changes,reply);
  return reply;
exception
  when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
end $$;

create function public.save_match_score(p_request_id uuid,p_input jsonb) returns jsonb
language sql set search_path = '' security definer as $$
  select private.write_match_result('save_match_score',p_request_id,p_input);
$$;
create function public.publish_match_result(p_request_id uuid,p_input jsonb) returns jsonb
language sql set search_path = '' security definer as $$
  select private.write_match_result('publish_match_result',p_request_id,p_input);
$$;
create function public.correct_match_result(p_request_id uuid,p_input jsonb) returns jsonb
language sql set search_path = '' security definer as $$
  select private.write_match_result('correct_match_result',p_request_id,p_input);
$$;
create function public.set_match_score_profile_active(p_request_id uuid,p_input jsonb) returns jsonb
language sql set search_path = '' security definer as $$
  select private.write_match_result('set_match_score_profile_active',p_request_id,p_input);
$$;

revoke all on function private.prevent_result_history_edit(), private.protect_score_profile_version(),
  private.freeze_scored_match_participants(), private.require_match_result_admin(), private.match_result_integer(jsonb),
  private.match_result_revision_record(public.match_result_revisions), private.set_match_score_profile_active(jsonb),
  private.append_match_result(text,jsonb), private.write_match_result(text,uuid,jsonb)
  from public, anon, authenticated;
revoke all on function public.read_match_result(uuid,text), public.list_match_result_revisions(uuid,integer,integer),
  public.list_match_score_profiles(uuid,text), public.save_match_score(uuid,jsonb), public.publish_match_result(uuid,jsonb),
  public.correct_match_result(uuid,jsonb), public.set_match_score_profile_active(uuid,jsonb)
  from public, anon, authenticated;
grant execute on function public.read_match_result(uuid,text) to anon, authenticated;
grant execute on function public.list_match_result_revisions(uuid,integer,integer), public.list_match_score_profiles(uuid,text),
  public.save_match_score(uuid,jsonb), public.publish_match_result(uuid,jsonb), public.correct_match_result(uuid,jsonb),
  public.set_match_score_profile_active(uuid,jsonb) to authenticated;

commit;
