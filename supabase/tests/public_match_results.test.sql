begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(23);

insert into auth.users(id,email,email_confirmed_at) values
  (md5('phase34-admin')::uuid,'phase34-pgtap-admin@example.test',now()),
  (md5('phase34-student')::uuid,'phase34-pgtap-student@example.test',now());
update public.profiles set role='administrator' where id=md5('phase34-admin')::uuid;

insert into public.match_score_profiles(id,sport_id,division_key,version,score_format,units,min_score,max_score,
  allow_ties,allow_provisional,allow_final,approval_ref,is_active)
select md5('phase34-profile')::uuid,id,'phase34-sql',1,'integer_pair','Simulated counters',0,9,
  false,true,true,'Synthetic public result fixtures',true from public.sports where slug='demo-basketball';

insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
select md5('phase34-edition-' || f.key)::uuid,s.id,c.id,'phase34-' || f.key,'Public result fixture','公开赛果测试',
  f.status,case when f.status='published' then now() end,true
from public.seasons s cross join public.competition_series c
cross join (values ('public','published'::publication_status), ('archive','published'), ('draft','draft')) f(key,status)
where s.is_active and s.is_demo and c.slug='demo-sports-festival';
insert into public.competition_sports(id,competition_id,sport_id,division_key)
select md5('phase34-slot-' || f.key)::uuid,md5('phase34-edition-' || f.key)::uuid,s.id,'phase34-sql'
from public.sports s cross join (values ('public'),('archive'),('draft')) f(key) where s.slug='demo-basketball';
insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
  scheduled_at,status,visibility,published_at,is_demo)
select md5('phase34-match-' || f.key)::uuid,e.id,slot.id,'phase34-' || f.key,home.id,away.id,
  s.starts_at + interval '1 day',f.status,f.visibility,case when f.visibility='published' then now() end,true
from (values ('a','public','completed'::match_status,'published'::publication_status),
  ('b','public','completed','published'),('live','public','live','published'),
  ('hidden','archive','completed','published'),('draft','draft','scheduled','draft')) f(key,edition,status,visibility)
join public.competition_sports slot on slot.id=md5('phase34-slot-' || f.edition)::uuid
join public.competitions e on e.id=slot.competition_id join public.seasons s on s.id=e.season_id
join public.colleges home on home.slug='shaw' join public.colleges away on away.slug='muse';

create temporary table public_result_test(label text primary key, data jsonb);
grant select,insert on public_result_test to anon,authenticated;
insert into public_result_test values
  ('edition',jsonb_build_object('competitionId',md5('phase34-edition-public')::uuid)),
  ('archived',jsonb_build_object('competitionId',md5('phase34-edition-archive')::uuid)),
  ('unpublished',jsonb_build_object('competitionId',md5('phase34-edition-draft')::uuid));
insert into public_result_test
select 'scope',jsonb_build_object('seasonId',e.season_id,'sportId',s.id,'collegeId',away.id)
from public.competitions e join public.sports s on s.slug='demo-basketball'
join public.colleges away on away.slug='muse' where e.id=md5('phase34-edition-public')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase34-admin')::uuid::text,true);
select public.save_match_score(gen_random_uuid(),jsonb_build_object('matchId',md5('phase34-match-' || m.key)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',0,'kind',m.kind,'homeScore',3,'awayScore',1))
from (values ('a','draft'),('b','draft'),('live','provisional'),('hidden','draft'),('draft','draft')) m(key,kind);
select public.publish_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('phase34-match-' || m.key)::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',1,'revisionNo',1)) from (values ('a'),('b'),('hidden')) m(key);
select public.correct_match_result(gen_random_uuid(),jsonb_build_object('matchId',md5('phase34-match-a')::uuid,
  'expectedMatchVersion',1,'expectedResultVersion',2,'homeScore',6,'awayScore',1,'reason','Private synthetic correction'));
select public.archive_competition(gen_random_uuid(),jsonb_build_object(
  'id',md5('phase34-edition-archive')::uuid,'expectedVersion',1,'reason','Synthetic fixture'));
reset role;

set local role anon;
select is((select jsonb_array_length(public.list_published_match_results(data)->'items')
  from public_result_test where label='edition'),2,'anonymous callers see exactly two finals');
select is((select jsonb_array_length(public.list_published_match_results(data)->'items')
  from public_result_test where label='archived'),0,'archiving the edition hides an earlier final');
select is((select jsonb_array_length(public.list_published_match_results(data)->'items')
  from public_result_test where label='unpublished'),0,'unpublished edition is hidden');
select is((select jsonb_array_length(public.list_published_match_results(data || '{"status":"live"}')->'items')
  from public_result_test where label='edition'),0,'live filter cannot expose provisional scores');
select is((select jsonb_array_length(public.list_published_match_results(data || '{"status":"completed"}')->'items')
  from public_result_test where label='edition'),2,'completed filter returns finals');
select throws_ok($$select public.list_published_match_results('{"scope":"admin"}')$$,'PT422',null,
  'public endpoint rejects a private scope parameter');
select throws_ok($$select public.list_published_match_results('{"cursor":{"matchId":"broken"}}')$$,'PT422',null,
  'cursor requires a valid key pair');
select throws_ok($$select public.list_published_match_results('{"limit":101}')$$,'PT422',null,'limit is capped');
select throws_ok($$select * from private.published_match_result_sources$$,'42501',null,'source view is private');
select throws_ok($$select public.list_match_result_revisions(md5('phase34-match-a')::uuid)$$,'42501',null,'history remains private');
select is((select jsonb_array_length(public.list_published_match_results(c.data || s.data)->'items')
  from public_result_test c cross join public_result_test s where c.label='edition' and s.label='scope'),
  2,'combined season, sport, competition and away college filters work');
select is((select jsonb_array_length(public.list_published_match_results(data || jsonb_build_object('seasonId',gen_random_uuid()))->'items')
  from public_result_test where label='edition'),0,'unmatched season returns empty list');
select is((select jsonb_array_length(public.list_published_match_results(data || jsonb_build_object('collegeId',gen_random_uuid()))->'items')
  from public_result_test where label='edition'),0,'unmatched college returns empty list');
select is((select jsonb_array_length(public.list_published_match_results(data || jsonb_build_object('sportId',gen_random_uuid()))->'items')
  from public_result_test where label='edition'),0,'unmatched sport returns empty list');
insert into public_result_test
select 'p1',public.list_published_match_results(data || '{"limit":1}') from public_result_test where label='edition';
insert into public_result_test
select 'p2',public.list_published_match_results(e.data || jsonb_build_object('limit',1,'cursor',p.data->'nextCursor'))
from public_result_test e cross join public_result_test p where e.label='edition' and p.label='p1';
select is((select data#>>'{items,0,result,matchId}' from public_result_test where label='p1'),
  greatest(md5('phase34-match-a')::uuid,md5('phase34-match-b')::uuid)::text,'match ID breaks equal timestamps');
select is((select data#>>'{items,0,result,matchId}' from public_result_test where label='p2'),
  least(md5('phase34-match-a')::uuid,md5('phase34-match-b')::uuid)::text,'next page does not duplicate the tied first row');
select is((select data->'nextCursor' from public_result_test where label='p2'),'null'::jsonb,'last page has no cursor');
select is((select item->'result' from public_result_test, jsonb_array_elements(data->'items') item
  where label in ('p1','p2') and item#>>'{result,matchId}'=md5('phase34-match-a')::uuid::text),
  public.read_match_result(md5('phase34-match-a')::uuid),'list and detail agree on the corrected final');
select ok((select bool_and(not (item ?| array['recordedBy','reason','profileId','profileVersion','auditReceipt','visible'])
  and not (item->'result' ?| array['recordedBy','reason','profileId','profileVersion','auditReceipt']))
  from public_result_test, jsonb_array_elements(data->'items') item where label in ('p1','p2')),
  'public projection has no private fields');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',md5('phase34-student')::uuid::text,true);
select is((select public.list_published_match_results(data || '{"limit":1}') from public_result_test where label='edition'),
  (select data from public_result_test where label='p1'),'student and anonymous responses are identical');
select throws_ok($$select public.read_admin_match_result_dashboard('{}')$$,'PT403',null,'student cannot switch to admin summaries');
reset role;

-- Exercise the fixture visibility predicate independently of the normal write lifecycle.
update public.matches set visibility='draft',published_at=null where id=md5('phase34-match-a')::uuid;
set local role anon;
select is((select jsonb_array_length(public.list_published_match_results(data)->'items')
  from public_result_test where label='edition'),1,'an unpublished fixture is hidden even with a stored final');
select is(public.read_match_result(md5('phase34-match-a')::uuid),null::jsonb,'single-result read also hides the fixture');
reset role;
set constraints all immediate;
select * from finish();
rollback;
