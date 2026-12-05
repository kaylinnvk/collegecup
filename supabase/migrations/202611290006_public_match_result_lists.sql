begin;

create index match_results_public_final_lookup on public.match_results(match_id)
  include (visible_revision_no) where visible_kind = 'published';

-- This private source contains only the current final of a completed, visible fixture.
create view private.published_match_result_sources with (security_invoker = true) as
select m.id as match_id, m.competition_id, e.season_id, slot.sport_id,
  m.home_college_id, m.away_college_id, m.scheduled_at, m.status as match_status,
  m.venue_en, m.venue_zh, m.is_demo, e.title_en, e.title_zh,
  slot.division_key, slot.division_name_en, slot.division_name_zh,
  r.revision_no, r.home_score, r.away_score, r.created_at as recorded_at
from public.matches m
join public.competitions e on e.id = m.competition_id
join public.competition_sports slot on slot.id = m.competition_sport_id
join public.match_results h on h.match_id = m.id and h.visible_kind = 'published'
join public.match_result_revisions r on (r.match_id,r.revision_no) = (h.match_id,h.visible_revision_no)
where m.status = 'completed' and m.visibility = 'published' and e.status = 'published'
  and r.kind = 'published';

revoke all on private.published_match_result_sources from public, anon, authenticated, service_role;

create function public.list_published_match_results(p_filters jsonb default '{}')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  page_size integer;
  season_filter uuid;
  competition_filter uuid;
  sport_filter uuid;
  college_filter uuid;
  status_filter public.match_status;
  after_time timestamptz;
  after_match uuid;
  reply jsonb;
begin
  if jsonb_typeof(p_filters) is distinct from 'object'
    or p_filters - array['seasonId','competitionId','sportId','collegeId','status','limit','cursor'] <> '{}' then
    raise sqlstate 'PT422';
  end if;
  page_size := case when p_filters ? 'limit' then private.match_result_integer(p_filters->'limit') else 25 end;
  if page_size not between 1 and 100 then raise sqlstate 'PT422'; end if;
  season_filter := (p_filters->>'seasonId')::uuid;
  competition_filter := (p_filters->>'competitionId')::uuid;
  sport_filter := (p_filters->>'sportId')::uuid;
  college_filter := (p_filters->>'collegeId')::uuid;
  status_filter := (p_filters->>'status')::public.match_status;

  if p_filters ? 'cursor' then
    if jsonb_typeof(p_filters->'cursor') is distinct from 'object'
      or (p_filters->'cursor') - array['scheduledAt','matchId'] <> '{}' then raise sqlstate 'PT422'; end if;
    after_time := private.sports_instant(p_filters#>>'{cursor,scheduledAt}');
    after_match := (p_filters#>>'{cursor,matchId}')::uuid;
    if after_time is null or after_match is null then raise sqlstate 'PT422'; end if;
  end if;

  with candidate as materialized (
    select * from private.published_match_result_sources p
    where (season_filter is null or p.season_id = season_filter)
      and (competition_filter is null or p.competition_id = competition_filter)
      and (sport_filter is null or p.sport_id = sport_filter)
      and (college_filter is null or p.home_college_id = college_filter or p.away_college_id = college_filter)
      and (status_filter is null or p.match_status = status_filter)
      and (after_time is null or (p.scheduled_at,p.match_id) < (after_time,after_match))
    order by p.scheduled_at desc,p.match_id desc
    limit page_size + 1
  ), page as (
    select * from candidate order by scheduled_at desc,match_id desc limit page_size
  ), boundary as (
    select scheduled_at,match_id from page order by scheduled_at,match_id limit 1
  )
  select jsonb_build_object(
    'items',coalesce(jsonb_agg(jsonb_build_object(
      'competition',jsonb_build_object('id',p.competition_id,'title',jsonb_build_object('en',p.title_en,'zh',p.title_zh)),
      'sport',jsonb_build_object('id',s.id,'name',jsonb_build_object('en',s.name_en,'zh',s.name_zh)),
      'division',jsonb_build_object('key',p.division_key,'name',case when p.division_name_en is not null then
        jsonb_build_object('en',p.division_name_en,'zh',p.division_name_zh) end),
      'homeCollege',jsonb_build_object('id',home.id,'slug',home.slug,'name',jsonb_build_object('en',home.name_en,'zh',home.name_zh)),
      'awayCollege',jsonb_build_object('id',away.id,'slug',away.slug,'name',jsonb_build_object('en',away.name_en,'zh',away.name_zh)),
      'scheduledAt',p.scheduled_at,
      'venue',case when p.venue_en is not null then jsonb_build_object('en',p.venue_en,'zh',p.venue_zh) end,
      'result',jsonb_build_object('matchId',p.match_id,'revisionNo',p.revision_no,'kind','published',
        'homeScore',p.home_score,'awayScore',p.away_score,'recordedAt',p.recorded_at,'isDemo',p.is_demo)
    ) order by p.scheduled_at desc,p.match_id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from candidate) > page_size then
      (select jsonb_build_object('scheduledAt',scheduled_at,'matchId',match_id) from boundary) end
  ) into reply
  from page p
  join public.sports s on s.id = p.sport_id
  join public.colleges home on home.id = p.home_college_id
  join public.colleges away on away.id = p.away_college_id;
  return reply;
exception when invalid_text_representation or numeric_value_out_of_range or invalid_datetime_format
  or datetime_field_overflow then raise sqlstate 'PT422';
end $$;

revoke all on function public.list_published_match_results(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.list_published_match_results(jsonb) to anon, authenticated;

commit;
