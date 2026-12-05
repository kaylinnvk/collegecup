begin;

create function public.read_admin_match_result_dashboard(p_filters jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  page_size integer;
  page_offset integer;
  search_text text;
  selected_status text;
  selected_match uuid;
  selected_season uuid;
  selected_edition uuid;
  selected_sport uuid;
  selected_college uuid;
  reply jsonb;
begin
  perform private.require_match_result_admin();
  if jsonb_typeof(p_filters) is distinct from 'object'
    or p_filters - array['matchId','seasonId','competitionId','sportId','collegeId','status','search','limit','cursor'] <> '{}' then
    raise sqlstate 'PT422';
  end if;
  page_size := case when p_filters ? 'limit' then private.match_result_integer(p_filters->'limit') else 25 end;
  page_offset := case when p_filters ? 'cursor' then private.match_result_integer(p_filters->'cursor') else 0 end;
  search_text := lower(btrim(p_filters->>'search'));
  selected_status := p_filters->>'status';
  if page_size not between 1 and 100 or char_length(search_text) > 120
    or selected_status not in ('none','draft','provisional','published') then
    raise sqlstate 'PT422';
  end if;
  selected_match := (p_filters->>'matchId')::uuid;
  selected_season := (p_filters->>'seasonId')::uuid;
  selected_edition := (p_filters->>'competitionId')::uuid;
  selected_sport := (p_filters->>'sportId')::uuid;
  selected_college := (p_filters->>'collegeId')::uuid;

  with base as (
    select m.id, m.scheduled_at, m.status, m.visibility, e.status as edition_status,
      e.title_en, e.title_zh, s.id as sport_id, s.name_en, s.name_zh, slot.division_key,
      slot.division_name_en, slot.division_name_zh, r.kind, r.home_score, r.away_score,
      p.id as profile_id, pin.profile_id is not null as pinned,
      case when suspended.profile_id is not null then 'suspended'
        when p.approval_ref is null then 'missing' else 'approved' end as profile_status,
      coalesce(m.visibility = 'published' and e.status = 'published' and suspended.profile_id is null
        and p.approval_ref is not null and (
          (m.status = 'live' and p.allow_provisional) or (m.status = 'completed' and p.allow_final)
        ),false) as eligible
    from public.matches m
    join public.competitions e on e.id = m.competition_id
    join public.competition_sports slot on slot.id = m.competition_sport_id
    join public.sports s on s.id = slot.sport_id
    join public.colleges home on home.id = m.home_college_id
    join public.colleges away on away.id = m.away_college_id
    left join public.competition_score_profile_pins pin on pin.competition_sport_id = slot.id
    left join public.match_score_profiles p on (
      (pin.profile_id is not null and p.id = pin.profile_id) or
      (pin.profile_id is null and p.sport_id = s.id and p.division_key = slot.division_key and p.is_active)
    )
    left join private.match_score_profile_suspensions suspended on suspended.profile_id = p.id
    left join public.match_results h on h.match_id = m.id
    left join public.match_result_revisions r on (r.match_id,r.revision_no) = (h.match_id,h.latest_revision_no)
    where (selected_match is null or m.id = selected_match)
      and (selected_season is null or e.season_id = selected_season)
      and (selected_edition is null or e.id = selected_edition)
      and (selected_sport is null or s.id = selected_sport)
      and (selected_college is null or selected_college in (home.id,away.id))
      and (selected_status is null or coalesce(r.kind::text,'none') = selected_status)
      and (coalesce(search_text,'') = '' or strpos(lower(concat_ws(' ',m.id::text,m.fixture_key,
        home.name_en,home.name_zh,away.name_en,away.name_zh)),search_text)>0)
  ), page as (
    select * from base order by scheduled_at nulls last,id limit page_size offset page_offset
  ), totals as (
    select count(*) as total, count(*) filter (where eligible) as eligible,
      count(*) filter (where eligible and (kind is null or kind = 'draft')) as awaiting,
      count(*) filter (where kind = 'provisional') as provisional,
      count(*) filter (where kind = 'published') as published,
      count(*) filter (where profile_status = 'suspended' and kind is not null) as review
    from base
  )
  select jsonb_build_object(
    'counts',jsonb_build_object('eligible',eligible,'awaiting',awaiting,'provisional',provisional,
      'published',published,'review',review),
    'nextCursor',case when page_offset::bigint + page_size < total then page_offset + page_size end,
    'items',(select coalesce(jsonb_agg(jsonb_build_object(
      'fixture',f.record || jsonb_build_object('version',f.version),
      'competitionTitle',jsonb_build_object('en',p.title_en,'zh',p.title_zh),
      'editionStatus',p.edition_status,'sportId',p.sport_id,
      'sportName',jsonb_build_object('en',p.name_en,'zh',p.name_zh),'divisionKey',p.division_key,
      'divisionName',case when p.division_name_en is not null then
        jsonb_build_object('en',p.division_name_en,'zh',p.division_name_zh) end,
      'status',coalesce(p.kind::text,'none'),'profileId',p.profile_id,'profilePinned',p.pinned,
      'profileStatus',p.profile_status,'eligible',p.eligible,
      'publishedScore',case when p.kind='published' then
        jsonb_build_object('homeScore',p.home_score,'awayScore',p.away_score) end
    ) order by p.scheduled_at nulls last,p.id),'[]')
    from page p join public.fixture_catalog_v f on f.id = p.id)
  ) into reply from totals;
  return reply;
exception when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT422';
end $$;

revoke all on function public.read_admin_match_result_dashboard(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.read_admin_match_result_dashboard(jsonb) to authenticated;

commit;
