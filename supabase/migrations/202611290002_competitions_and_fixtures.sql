begin;

create type public.publication_status as enum ('draft', 'published', 'archived');
create type public.match_status as enum ('scheduled', 'live', 'completed', 'postponed', 'cancelled');
create domain private.catalog_key as text check (char_length(value) <= 60 and value ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
create domain private.catalog_name as text check (char_length(value) between 1 and 120 and btrim(value) <> '');

create table public.sports (
  id uuid primary key default gen_random_uuid(),
  slug private.catalog_key not null unique,
  name_en private.catalog_name not null,
  name_zh private.catalog_name not null,
  description_en text not null default '',
  description_zh text not null default '',
  is_active boolean not null default true,
  display_order integer not null default 0 check (display_order between 0 and 10000),
  is_demo boolean not null,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((description_en = '') = (description_zh = '')),
  check (char_length(description_en) <= 2000 and char_length(description_zh) <= 2000)
);
create index sports_catalog_order on public.sports(display_order, slug);

create table public.competition_series (
  id uuid primary key default gen_random_uuid(),
  slug private.catalog_key not null unique,
  title_en private.catalog_name not null,
  title_zh private.catalog_name not null,
  is_demo boolean not null,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons on delete restrict,
  series_id uuid not null references public.competition_series on delete restrict,
  edition_key private.catalog_key not null,
  title_en private.catalog_name not null,
  title_zh private.catalog_name not null,
  description_en text not null default '' check (char_length(description_en) <= 2000),
  description_zh text not null default '' check (char_length(description_zh) <= 2000),
  starts_at timestamptz,
  ends_at timestamptz,
  status public.publication_status not null default 'draft',
  published_at timestamptz,
  is_demo boolean not null,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season_id, series_id, edition_key),
  unique (id, season_id),
  check (ends_at > starts_at),
  check ((status = 'draft') = (published_at is null))
);
create index competitions_by_season on public.competitions(season_id, status, starts_at, id);
create index competitions_by_series on public.competitions(series_id);

create table public.competition_sports (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions on delete restrict,
  sport_id uuid not null references public.sports on delete restrict,
  division_key private.catalog_key not null default 'open',
  division_name_en private.catalog_name,
  division_name_zh private.catalog_name,
  unique (competition_id, sport_id, division_key),
  unique (id, competition_id),
  check ((division_name_en is null) = (division_name_zh is null))
);
create index competition_sports_by_sport on public.competition_sports(sport_id, competition_id);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions on delete restrict,
  competition_sport_id uuid not null,
  fixture_key private.catalog_key not null,
  home_college_id uuid not null references public.colleges on delete restrict,
  away_college_id uuid not null references public.colleges on delete restrict,
  scheduled_at timestamptz,
  venue_en private.catalog_name,
  venue_zh private.catalog_name,
  status public.match_status not null default 'scheduled',
  visibility public.publication_status not null default 'draft',
  published_at timestamptz,
  is_demo boolean not null,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (competition_sport_id, competition_id) references public.competition_sports(id, competition_id) on delete restrict,
  unique (competition_id, fixture_key),
  unique (id, competition_id),
  check (home_college_id <> away_college_id),
  check ((venue_en is null) = (venue_zh is null)),
  check ((visibility = 'draft') = (published_at is null)),
  check (visibility = 'draft' or status in ('postponed', 'cancelled') or scheduled_at is not null),
  check (visibility <> 'archived' or status = 'cancelled')
);
create index matches_by_competition on public.matches(competition_id, status, scheduled_at, id);
create index matches_by_slot on public.matches(competition_sport_id, competition_id);
create index matches_public_schedule on public.matches(status, scheduled_at, id) where visibility = 'published';
create index matches_by_home on public.matches(home_college_id, scheduled_at);
create index matches_by_away on public.matches(away_college_id, scheduled_at);

alter table public.sports enable row level security;
alter table public.competition_series enable row level security;
alter table public.competitions enable row level security;
alter table public.competition_sports enable row level security;
alter table public.matches enable row level security;
revoke all on public.sports, public.competition_series, public.competitions, public.competition_sports,
  public.matches from public, anon, authenticated;
grant select on public.sports, public.competition_series, public.competitions, public.competition_sports,
  public.matches to anon, authenticated;

create policy competitions_public_read on public.competitions for select to anon, authenticated using (status = 'published');
create policy slots_public_read on public.competition_sports for select to anon, authenticated using (exists (
  select 1 from public.competitions e where e.id = competition_id and e.status = 'published'
));
create policy matches_public_read on public.matches for select to anon, authenticated using (visibility = 'published' and exists (
  select 1 from public.competitions e where e.id = competition_id and e.status = 'published'
));
create policy series_public_read on public.competition_series for select to anon, authenticated using (exists (
  select 1 from public.competitions e where e.series_id = competition_series.id and e.status = 'published'
));
create policy sports_public_read on public.sports for select to anon, authenticated using (is_active or exists (
  select 1 from public.competition_sports s join public.competitions e on e.id = s.competition_id
  where s.sport_id = sports.id and e.status = 'published'
));
create policy competitions_admin_read on public.competitions for select to authenticated using ((select public.is_admin()));
create policy slots_admin_read on public.competition_sports for select to authenticated using ((select public.is_admin()));
create policy matches_admin_read on public.matches for select to authenticated using ((select public.is_admin()));
create policy series_admin_read on public.competition_series for select to authenticated using ((select public.is_admin()));
create policy sports_admin_read on public.sports for select to authenticated using ((select public.is_admin()));

-- Safe projections. Invoker views preserve the underlying SELECT policies.
create view public.sport_catalog_v with (security_invoker = true) as select
  id, slug, version, is_active, display_order,
  jsonb_build_object('id', id, 'slug', slug, 'name', jsonb_build_object('en', name_en, 'zh', name_zh),
    'description', jsonb_build_object('en', description_en, 'zh', description_zh),
    'isActive', is_active, 'displayOrder', display_order, 'isDemo', is_demo,
    'createdAt', created_at, 'updatedAt', updated_at) as record from public.sports;

create view public.competition_catalog_v with (security_invoker = true) as select
  e.id, e.season_id, e.status, e.starts_at, e.version,
  jsonb_build_object('id', e.id, 'seasonId', e.season_id, 'seriesId', e.series_id, 'editionKey', e.edition_key,
    'title', jsonb_build_object('en', e.title_en, 'zh', e.title_zh),
    'description', jsonb_build_object('en', e.description_en, 'zh', e.description_zh),
    'startsAt', e.starts_at, 'endsAt', e.ends_at, 'publishedAt', e.published_at,
    'status', e.status, 'updatedAt', e.updated_at, 'isDemo', e.is_demo,
    'sportSlots', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'sport', s.record, 'divisionKey', c.division_key,
      'divisionName', case when c.division_name_en is not null then
        jsonb_build_object('en', c.division_name_en, 'zh', c.division_name_zh) end
    ) order by c.division_key, c.id) from public.competition_sports c
      join public.sport_catalog_v s on s.id = c.sport_id where c.competition_id = e.id), '[]'::jsonb)
  ) as record from public.competitions e;

create view public.fixture_catalog_v with (security_invoker = true) as select
  m.id, m.competition_id, e.season_id, e.status as edition_status, m.status,
  m.visibility, m.home_college_id, m.away_college_id, m.scheduled_at, m.version,
  jsonb_build_object('id', m.id, 'competitionId', m.competition_id, 'competitionSportId', m.competition_sport_id,
    'fixtureKey', m.fixture_key,
    'homeCollege', jsonb_build_object('id', h.id, 'slug', h.slug, 'name', jsonb_build_object('en', h.name_en, 'zh', h.name_zh), 'isDemo', h.is_demo),
    'awayCollege', jsonb_build_object('id', a.id, 'slug', a.slug, 'name', jsonb_build_object('en', a.name_en, 'zh', a.name_zh), 'isDemo', a.is_demo),
    'scheduledAt', m.scheduled_at, 'venue', case when m.venue_en is not null then
      jsonb_build_object('en', m.venue_en, 'zh', m.venue_zh) end,
    'status', m.status, 'visibility', m.visibility, 'publishedAt', m.published_at,
    'updatedAt', m.updated_at, 'isDemo', m.is_demo
  ) as record from public.matches m join public.competitions e on e.id = m.competition_id
    join public.colleges h on h.id = m.home_college_id join public.colleges a on a.id = m.away_college_id;

revoke all on public.sport_catalog_v, public.competition_catalog_v, public.fixture_catalog_v from public, anon, authenticated;
grant select on public.sport_catalog_v, public.competition_catalog_v, public.fixture_catalog_v to anon, authenticated;

create function public.read_sports_data(p_kind text, p_scope text, p_filters jsonb)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  page_limit integer := coalesce((p_filters->>'limit')::integer, 25);
  page_offset integer := coalesce((p_filters->>'cursor')::integer, 0);
  requested_id uuid := (p_filters->>'id')::uuid;
  season_filter uuid := (p_filters->>'seasonId')::uuid;
  edition_filter uuid := (p_filters->>'competitionId')::uuid;
  sport_filter uuid := (p_filters->>'sportId')::uuid;
  college_filter uuid := (p_filters->>'collegeId')::uuid;
  from_date timestamptz := (p_filters->>'from')::timestamptz;
  until_date timestamptz := (p_filters->>'to')::timestamptz;
  filtered_status text := p_filters->>'status';
  admin_scope boolean := p_scope = 'admin';
  items jsonb;
  more boolean;
begin
  if p_scope is null or p_scope not in ('public','admin') or page_limit not between 1 and 100
    or page_offset not between 0 and 99999999 or from_date > until_date then raise sqlstate 'PT422'; end if;
  if admin_scope then
    if auth.uid() is null then raise sqlstate 'PT401'; end if;
    if not public.is_admin() then raise sqlstate 'PT403'; end if;
  end if;
  if p_kind = 'sports' then
    select coalesce(jsonb_agg(q.value order by q.display_order, q.slug), '[]') into items from (
      select display_order, slug, record || case when admin_scope then jsonb_build_object('version', version) else '{}' end as value
      from public.sport_catalog_v where (admin_scope or is_active) and (requested_id is null or id = requested_id)
      order by display_order, slug limit page_limit + 1 offset page_offset
    ) q;
  elsif p_kind = 'series' then
    select coalesce(jsonb_agg(q.value order by q.slug), '[]') into items from (
      select s.slug, jsonb_build_object('id', s.id, 'slug', s.slug, 'title', jsonb_build_object('en', s.title_en, 'zh', s.title_zh),
        'isDemo', s.is_demo, 'createdAt', s.created_at, 'updatedAt', s.updated_at)
        || case when admin_scope then jsonb_build_object('version', s.version) else '{}' end as value
      from public.competition_series s where (requested_id is null or s.id = requested_id) and (admin_scope or exists (
        select 1 from public.competitions e where e.series_id = s.id and e.status = 'published'
      )) order by s.slug limit page_limit + 1 offset page_offset
    ) q;
  elsif p_kind = 'competitions' then
    select coalesce(jsonb_agg(q.value order by q.starts_at, q.id), '[]') into items from (
      select e.starts_at, e.id, e.record || case when admin_scope then jsonb_build_object('version', e.version) else '{}' end as value
      from public.competition_catalog_v e where (admin_scope or e.status = 'published')
        and (requested_id is null or e.id = requested_id) and (season_filter is null or e.season_id = season_filter)
        and (filtered_status is null or e.status::text = filtered_status)
        and (sport_filter is null or exists (select 1 from public.competition_sports s where s.competition_id = e.id and s.sport_id = sport_filter))
      order by e.starts_at, e.id limit page_limit + 1 offset page_offset
    ) q;
  elsif p_kind = 'matches' then
    select coalesce(jsonb_agg(q.value order by q.scheduled_at, q.id), '[]') into items from (
      select m.scheduled_at, m.id, m.record || case when admin_scope then jsonb_build_object('version', m.version) else '{}' end as value
      from public.fixture_catalog_v m where (admin_scope or (m.visibility = 'published' and m.edition_status = 'published'))
        and (requested_id is null or m.id = requested_id) and (season_filter is null or m.season_id = season_filter)
        and (edition_filter is null or m.competition_id = edition_filter)
        and (college_filter is null or college_filter in (m.home_college_id, m.away_college_id))
        and (from_date is null or m.scheduled_at >= from_date) and (until_date is null or m.scheduled_at <= until_date)
        and (filtered_status is null or m.status::text = filtered_status)
      order by m.scheduled_at, m.id limit page_limit + 1 offset page_offset
    ) q;
  else
    raise sqlstate 'PT422';
  end if;
  more := jsonb_array_length(items) > page_limit;
  if more then items := items - page_limit; end if;
  return jsonb_build_object('items', items, 'nextCursor', case when more then (page_offset + page_limit)::text end);
end;
$$;
revoke all on function public.read_sports_data(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.read_sports_data(text, text, jsonb) to anon, authenticated;

create function private.sports_instant(input text) returns timestamptz
language plpgsql set search_path = '' as $$
begin
  if input is not null and input !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$' then
    raise sqlstate 'PT422';
  end if;
  return input::timestamptz;
end $$;

create function private.replace_edition_slots(edition public.competitions, slots jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  entry jsonb;
  old_slot public.competition_sports;
  sport public.sports;
  retained uuid[] := '{}';
  slot_id uuid;
  division text;
begin
  if slots is null or jsonb_typeof(slots) <> 'array' then raise sqlstate 'PT422'; end if;
  if jsonb_array_length(slots) > 30 then raise sqlstate 'PT422'; end if;
  for entry in select value from jsonb_array_elements(slots) loop
    if jsonb_typeof(entry) <> 'object' or entry - array['id','sportId','divisionKey','divisionName'] <> '{}' then
      raise sqlstate 'PT422';
    end if;
    slot_id := (entry->>'id')::uuid;
    division := entry->>'divisionKey';
    select * into sport from public.sports where id = (entry->>'sportId')::uuid for share;
    if not found then raise sqlstate 'PT404'; end if;
    if sport.is_demo <> edition.is_demo then raise sqlstate 'PT422'; end if;
    if slot_id is null then
      if edition.status <> 'draft' or not sport.is_active then raise sqlstate 'PT422'; end if;
      insert into public.competition_sports(competition_id,sport_id,division_key,division_name_en,division_name_zh)
        values(edition.id,sport.id,division,btrim(entry#>>'{divisionName,en}'),btrim(entry#>>'{divisionName,zh}'))
        returning id into slot_id;
    else
      if slot_id = any(retained) then raise sqlstate 'PT422'; end if;
      select * into old_slot from public.competition_sports where id = slot_id and competition_id = edition.id;
      if not found then raise sqlstate 'PT422'; end if;
      if (old_slot.sport_id,old_slot.division_key) is distinct from (sport.id,division) then
        if not sport.is_active then raise sqlstate 'PT422'; end if;
        if edition.status <> 'draft' or exists (select 1 from public.matches where competition_sport_id = slot_id) then
          raise sqlstate 'PT409';
        end if;
      end if;
      update public.competition_sports set sport_id = sport.id, division_key = division,
        division_name_en = btrim(entry#>>'{divisionName,en}'), division_name_zh = btrim(entry#>>'{divisionName,zh}')
        where id = slot_id;
    end if;
    retained := array_append(retained,slot_id);
  end loop;
  if edition.status <> 'draft' and exists (
    select 1 from public.competition_sports where competition_id = edition.id and not (id = any(retained))
  ) then raise sqlstate 'PT409'; end if;
  delete from public.competition_sports where competition_id = edition.id and not (id = any(retained));
end $$;

create function private.save_fixture(action text, target uuid, expected integer, input jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  edition public.competitions;
  season public.seasons;
  fixture public.matches;
  edition_id uuid;
  slot_id uuid;
  home_id uuid;
  away_id uuid;
  scheduled timestamptz;
  next_status public.match_status;
  next_visibility public.publication_status;
  reason text := nullif(btrim(input->>'reason'),'');
begin
  if action = 'create_match' then edition_id := (input->>'competitionId')::uuid;
  else select competition_id into edition_id from public.matches where id = target; end if;
  select * into edition from public.competitions where id = edition_id for update;
  if not found then raise sqlstate 'PT404'; end if;
  if edition.status = 'archived' then raise sqlstate 'PT409'; end if;
  select * into season from public.seasons where id = edition.season_id for share;
  if action <> 'create_match' then
    select * into fixture from public.matches where id = target for update;
    if fixture.version <> expected or fixture.visibility = 'archived' then raise sqlstate 'PT409'; end if;
  end if;
  scheduled := private.sports_instant(input->>'scheduledAt');
  if action = 'update_match_status' then
    next_status := (input->>'status')::public.match_status;
    if next_status is null then raise sqlstate 'PT422'; end if;
    if not ((fixture.status = 'scheduled' and next_status in ('live','completed','postponed','cancelled')) or
      (fixture.status = 'live' and next_status in ('completed','postponed','cancelled')) or
      (fixture.status = 'postponed' and next_status in ('scheduled','cancelled'))) then raise sqlstate 'PT409'; end if;
    if next_status in ('postponed','cancelled') or (fixture.status = 'scheduled' and next_status = 'completed')
      or (fixture.status = 'postponed' and next_status = 'scheduled' and fixture.visibility = 'published') then
      if reason is null then raise sqlstate 'PT422'; end if;
    end if;
    if fixture.status = 'postponed' and next_status = 'scheduled' then
      if scheduled is null or scheduled is not distinct from fixture.scheduled_at then raise sqlstate 'PT422'; end if;
    else
      if input ? 'scheduledAt' and scheduled is distinct from fixture.scheduled_at then raise sqlstate 'PT422'; end if;
      scheduled := fixture.scheduled_at;
    end if;
    if next_status in ('live','completed') and scheduled is null then raise sqlstate 'PT422'; end if;
  else
    slot_id := (input->>'competitionSportId')::uuid;
    home_id := (input->>'homeCollegeId')::uuid;
    away_id := (input->>'awayCollegeId')::uuid;
    if slot_id is null or home_id is null or away_id is null or home_id = away_id then raise sqlstate 'PT422'; end if;
    if not exists (select 1 from public.competition_sports where id = slot_id and competition_id = edition.id)
      or (select count(*) from public.colleges where id in (home_id,away_id) and is_demo = edition.is_demo) <> 2
    then raise sqlstate 'PT422'; end if;
    if action = 'update_match' then
      next_visibility := coalesce((input->>'visibility')::public.publication_status,fixture.visibility);
      if next_visibility <> fixture.visibility and not (
        (fixture.visibility = 'draft' and next_visibility = 'published' and edition.status = 'published') or
        (fixture.visibility = 'published' and next_visibility = 'archived' and fixture.status = 'cancelled' and reason is not null)
      ) then raise sqlstate 'PT409'; end if;
      if scheduled is distinct from fixture.scheduled_at then
        if fixture.status <> 'scheduled' then raise sqlstate 'PT409'; end if;
        if fixture.visibility = 'published' and reason is null then raise sqlstate 'PT422'; end if;
      end if;
      if fixture.status in ('completed','cancelled') and (slot_id,home_id,away_id)
        is distinct from (fixture.competition_sport_id,fixture.home_college_id,fixture.away_college_id)
      then raise sqlstate 'PT409'; end if;
    end if;
  end if;
  if scheduled not between season.starts_at and season.ends_at or scheduled < edition.starts_at or scheduled > edition.ends_at then
    raise sqlstate 'PT422';
  end if;
  if action = 'create_match' then
    insert into public.matches(competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,scheduled_at,venue_en,venue_zh,is_demo)
      values(edition.id,slot_id,input->>'fixtureKey',home_id,away_id,scheduled,btrim(input#>>'{venue,en}'),
        btrim(input#>>'{venue,zh}'),edition.is_demo) returning id into target;
  elsif action = 'update_match' then
    update public.matches set competition_sport_id = slot_id, home_college_id = home_id, away_college_id = away_id,
      scheduled_at = scheduled, venue_en = btrim(input#>>'{venue,en}'), venue_zh = btrim(input#>>'{venue,zh}'),
      visibility = next_visibility, published_at = case when next_visibility = 'published' and fixture.visibility = 'draft'
        then statement_timestamp() else fixture.published_at end,
      version = version + 1, updated_at = statement_timestamp() where id = target;
  else
    update public.matches set status = next_status, scheduled_at = scheduled, version = version + 1,
      updated_at = statement_timestamp() where id = target;
  end if;
  return target;
end $$;

create function private.write_sports(action text, request uuid, input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  fingerprint text;
  receipt public.admin_audit_log;
  kind text;
  fields text[];
  target uuid;
  expected integer;
  edition public.competitions;
  season public.seasons;
  series public.competition_series;
  starts timestamptz;
  ends timestamptz;
  reason text;
  before_record jsonb;
  reply jsonb;
begin
  if actor is null then raise sqlstate 'PT401'; end if;
  perform pg_catalog.pg_advisory_xact_lock_shared(981162,1);
  if not public.is_admin() then raise sqlstate 'PT403'; end if;
  if request is null or input is null or jsonb_typeof(input) <> 'object' then raise sqlstate 'PT422'; end if;
  case action
    when 'create_sport' then kind := 'sports'; fields := array['seasonId','slug','name','description','isActive','displayOrder'];
    when 'update_sport' then kind := 'sports'; fields := array['id','expectedVersion','name','description','isActive','displayOrder'];
    when 'create_competition_series' then kind := 'series'; fields := array['seasonId','slug','title'];
    when 'update_competition_series' then kind := 'series'; fields := array['id','expectedVersion','title'];
    when 'create_competition' then kind := 'competitions'; fields := array['seasonId','seriesId','editionKey','title','description','startsAt','endsAt','sportSlots'];
    when 'update_competition' then kind := 'competitions'; fields := array['id','expectedVersion','title','description','startsAt','endsAt','sportSlots'];
    when 'publish_competition' then kind := 'competitions'; fields := array['id','expectedVersion'];
    when 'archive_competition' then kind := 'competitions'; fields := array['id','expectedVersion','reason'];
    when 'create_match' then kind := 'matches'; fields := array['competitionId','fixtureKey','competitionSportId','homeCollegeId','awayCollegeId','scheduledAt','venue'];
    when 'update_match' then kind := 'matches'; fields := array['id','expectedVersion','competitionSportId','homeCollegeId','awayCollegeId','scheduledAt','venue','visibility','reason'];
    when 'update_match_status' then kind := 'matches'; fields := array['id','expectedVersion','status','scheduledAt','reason'];
    else raise sqlstate 'PT422';
  end case;
  if input - fields <> '{}' then raise sqlstate 'PT422'; end if;
  target := (input->>'id')::uuid;
  expected := (input->>'expectedVersion')::integer;
  reason := btrim(input->>'reason');
  if action not like 'create_%' and (target is null or coalesce(expected,0) < 1) then raise sqlstate 'PT422'; end if;
  if reason is not null and char_length(reason) not between 1 and 300 then raise sqlstate 'PT422'; end if;
  fingerprint := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(input::text,'UTF8')),'hex');
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || action || ':' || request::text,0));
  select * into receipt from public.admin_audit_log where actor_id = actor and request_id = request and admin_audit_log.action = write_sports.action;
  if found then
    if receipt.request_fingerprint <> fingerprint then raise sqlstate 'PT409'; end if;
    return receipt.response_snapshot;
  end if;
  if target is not null then
    before_record := public.read_sports_data(kind,'admin',jsonb_build_object('id',target))->'items'->0;
    if before_record is null then raise sqlstate 'PT404'; end if;
    if (before_record->>'version')::integer <> expected then raise sqlstate 'PT409'; end if;
  end if;
  if action in ('create_sport','create_competition_series','create_competition') then
    select * into season from public.seasons where id = (input->>'seasonId')::uuid for share;
    if not found then raise sqlstate 'PT404'; end if;
  end if;
  if action = 'create_sport' then
    insert into public.sports(slug,name_en,name_zh,description_en,description_zh,is_active,display_order,is_demo)
      values(input->>'slug',btrim(input#>>'{name,en}'),btrim(input#>>'{name,zh}'),btrim(input#>>'{description,en}'),
        btrim(input#>>'{description,zh}'),(input->>'isActive')::boolean,(input->>'displayOrder')::integer,season.is_demo)
      returning id into target;
  elsif action = 'update_sport' then
    update public.sports set name_en = btrim(input#>>'{name,en}'), name_zh = btrim(input#>>'{name,zh}'),
      description_en = btrim(input#>>'{description,en}'), description_zh = btrim(input#>>'{description,zh}'),
      is_active = (input->>'isActive')::boolean, display_order = (input->>'displayOrder')::integer,
      version = version + 1, updated_at = statement_timestamp() where id = target and version = expected;
    if not found then raise sqlstate 'PT409'; end if;
  elsif action = 'create_competition_series' then
    insert into public.competition_series(slug,title_en,title_zh,is_demo)
      values(input->>'slug',btrim(input#>>'{title,en}'),btrim(input#>>'{title,zh}'),season.is_demo) returning id into target;
  elsif action = 'update_competition_series' then
    update public.competition_series set title_en = btrim(input#>>'{title,en}'), title_zh = btrim(input#>>'{title,zh}'),
      version = version + 1, updated_at = statement_timestamp() where id = target and version = expected;
    if not found then raise sqlstate 'PT409'; end if;
  elsif kind = 'matches' then
    target := private.save_fixture(action,target,expected,input);
  elsif kind = 'competitions' then
    if action = 'create_competition' then
      select * into series from public.competition_series where id = (input->>'seriesId')::uuid for share;
      if not found then raise sqlstate 'PT404'; end if;
      if series.is_demo <> season.is_demo then raise sqlstate 'PT422'; end if;
    else
      select * into edition from public.competitions where id = target for update;
      if edition.version <> expected or edition.status = 'archived' then raise sqlstate 'PT409'; end if;
      select * into season from public.seasons where id = edition.season_id for share;
    end if;
    if action in ('create_competition','update_competition') then
      starts := private.sports_instant(input->>'startsAt');
      ends := private.sports_instant(input->>'endsAt');
      if starts not between season.starts_at and season.ends_at or ends not between season.starts_at and season.ends_at
        or starts >= ends then raise sqlstate 'PT422'; end if;
      if action = 'create_competition' then
        insert into public.competitions(season_id,series_id,edition_key,title_en,title_zh,description_en,description_zh,starts_at,ends_at,is_demo)
          values(season.id,series.id,input->>'editionKey',btrim(input#>>'{title,en}'),btrim(input#>>'{title,zh}'),
            btrim(input#>>'{description,en}'),btrim(input#>>'{description,zh}'),starts,ends,season.is_demo)
          returning * into edition;
        target := edition.id;
      else
        if exists (select 1 from public.matches where competition_id = target and (scheduled_at < starts or scheduled_at > ends)) then
          raise sqlstate 'PT409';
        end if;
        update public.competitions set title_en = btrim(input#>>'{title,en}'), title_zh = btrim(input#>>'{title,zh}'),
          description_en = btrim(input#>>'{description,en}'), description_zh = btrim(input#>>'{description,zh}'),
          starts_at = starts, ends_at = ends, version = version + 1, updated_at = statement_timestamp()
          where id = target returning * into edition;
      end if;
      perform private.replace_edition_slots(edition,input->'sportSlots');
    elsif action = 'publish_competition' then
      if edition.status <> 'draft' then raise sqlstate 'PT409'; end if;
      if not exists (select 1 from public.competition_sports where competition_id = target) then raise sqlstate 'PT422'; end if;
      update public.competitions set status = 'published', published_at = statement_timestamp(),
        version = version + 1, updated_at = statement_timestamp() where id = target;
    else
      if edition.status <> 'published' then raise sqlstate 'PT409'; end if;
      if reason is null then raise sqlstate 'PT422'; end if;
      update public.competitions set status = 'archived', version = version + 1,
        updated_at = statement_timestamp() where id = target;
    end if;
  end if;
  reply := public.read_sports_data(kind,'admin',jsonb_build_object('id',target))->'items'->0;
  insert into public.admin_audit_log(actor_id,action,entity_type,entity_id,request_id,request_fingerprint,changes,response_snapshot)
    values(actor,action,kind,target,request,fingerprint,jsonb_strip_nulls(jsonb_build_object(
      'reason',reason,'priorStatus',before_record->'status','status',reply->'status','priorVisibility',before_record->'visibility',
      'visibility',reply->'visibility','priorSchedule',before_record->'scheduledAt','schedule',reply->'scheduledAt',
      'priorVersion',before_record->'version','version',reply->'version')),reply);
  return reply;
exception
  when foreign_key_violation or unique_violation then raise sqlstate 'PT409';
  when check_violation or not_null_violation or invalid_text_representation
    or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then raise sqlstate 'PT422';
end $$;

revoke all on function private.sports_instant(text), private.replace_edition_slots(public.competitions,jsonb),
  private.save_fixture(text,uuid,integer,jsonb), private.write_sports(text,uuid,jsonb) from public, anon, authenticated;

create function public.create_sport(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('create_sport',p_request_id,p_input)
$$;
create function public.update_sport(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('update_sport',p_request_id,p_input)
$$;
create function public.create_competition_series(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('create_competition_series',p_request_id,p_input)
$$;
create function public.update_competition_series(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('update_competition_series',p_request_id,p_input)
$$;
create function public.create_competition(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('create_competition',p_request_id,p_input)
$$;
create function public.update_competition(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('update_competition',p_request_id,p_input)
$$;
create function public.publish_competition(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('publish_competition',p_request_id,p_input)
$$;
create function public.archive_competition(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('archive_competition',p_request_id,p_input)
$$;
create function public.create_match(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('create_match',p_request_id,p_input)
$$;
create function public.update_match(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('update_match',p_request_id,p_input)
$$;
create function public.update_match_status(p_request_id uuid,p_input jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  select private.write_sports('update_match_status',p_request_id,p_input)
$$;

revoke all on function public.create_sport(uuid,jsonb),
  public.update_sport(uuid,jsonb),
  public.create_competition_series(uuid,jsonb),
  public.update_competition_series(uuid,jsonb),
  public.create_competition(uuid,jsonb),
  public.update_competition(uuid,jsonb),
  public.publish_competition(uuid,jsonb),
  public.archive_competition(uuid,jsonb),
  public.create_match(uuid,jsonb),
  public.update_match(uuid,jsonb),
  public.update_match_status(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.create_sport(uuid,jsonb),
  public.update_sport(uuid,jsonb),
  public.create_competition_series(uuid,jsonb),
  public.update_competition_series(uuid,jsonb),
  public.create_competition(uuid,jsonb),
  public.update_competition(uuid,jsonb),
  public.publish_competition(uuid,jsonb),
  public.archive_competition(uuid,jsonb),
  public.create_match(uuid,jsonb),
  public.update_match(uuid,jsonb),
  public.update_match_status(uuid,jsonb) to authenticated;

commit;
