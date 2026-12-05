import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { confirmEmail } from './local-mailpit.mjs';

const require = createRequire(
  new URL('../../node_modules/.phase31-tools/package.json', import.meta.url),
);
const { Client } = require('pg');
const id = () => crypto.randomUUID();
const rpc = {
  planApprove: 'approve_championship_certification_plan',
  planActivate: 'activate_championship_certification_plan',
  close: 'record_championship_opportunity_disposition',
  eligibility: 'record_championship_certification_eligibility',
  readiness: 'read_championship_certification_readiness',
  standings: 'read_championship_standings',
  certify: 'certify_championship_standings',
  snapshots: 'list_championship_certifications',
  snapshot: 'read_championship_certification',
  create: 'create_championship_award_draft',
  submit: 'submit_championship_award_draft',
  review: 'review_championship_award_outcome',
  publish: 'publish_championship_award',
  reverse: 'reverse_championship_award',
  replace: 'replace_championship_award',
  evidenceDraft: 'create_championship_academic_evidence_draft',
  evidenceApprove: 'approve_championship_academic_evidence_version',
  score: 'save_match_score',
  final: 'publish_match_result',
  correct: 'correct_match_result',
};

function connection(database = 'postgres') {
  const password = process.env.COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD;
  const port = Number(process.env.COLLEGE_CUP_LOCAL_DB_TEST_PORT ?? 54322);
  assert(password, 'Provide the local PostgreSQL test password');
  assert(Number.isInteger(port) && port > 0 && port < 65536);
  return new Client({
    host: '127.0.0.1',
    port,
    database,
    user: 'postgres',
    password,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
  });
}

function sdk(url = 'http://127.0.0.1:54321', key = process.env.COLLEGE_CUP_LOCAL_PUBLIC_KEY) {
  assert(
    key?.startsWith('sb_publishable_') ||
      (key && JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'),
  );
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function ok({ data, error }) {
  assert.equal(error?.code ?? error?.name ?? null, null, error?.message);
  return data;
}

async function begin(db, actor, api = true, repeatableRead = false) {
  await db.query(repeatableRead ? 'begin isolation level repeatable read' : 'begin');
  if (api) await db.query('set local role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
}

async function commit(db, actor, work, api = true) {
  await begin(db, actor, api);
  try {
    const result = await work(db);
    await db.query('commit');
    return result;
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}

async function command(db, name, payload, requestId = id()) {
  assert(Object.values(rpc).includes(name));
  const {
    rows: [row],
  } = await db.query(`select public.${name}($1,$2) value`, [requestId, payload]);
  return row.value;
}

async function read(db, name, payload) {
  assert([rpc.readiness, rpc.standings, rpc.snapshot, rpc.snapshots].includes(name));
  return (await db.query(`select public.${name}($1) value`, [payload])).rows[0].value;
}

const version = (candidate) => ({ id: candidate.id, expectedVersion: candidate.version });

async function reviewed(call, payload) {
  const draft = await call(rpc.create, payload);
  const submitted = await call(rpc.submit, version(draft));
  return call(rpc.review, {
    ...version(submitted),
    decision: 'approve',
    reason: 'Synthetic approved outcome',
  });
}

async function planDraft(db, fixture, revision) {
  const planId = id();
  const policyRefs = fixture.official
    ? Object.fromEntries(
        [
          'scoring',
          'roster',
          'certificationScopes',
          'eligibility',
          'cancellationReopening',
          'categoryOverlap',
          'editionWideContribution',
          'academicEvidence',
        ].map((key) => [key, 'Synthetic test policy']),
      )
    : {};
  await db.query(
    `insert into championship_private.certification_plans(id,season_id,version,policy_refs) values($1,$2,$3,$4)`,
    [planId, fixture.seasonId, revision, policyRefs],
  );
  if (fixture.official) {
    await db.query(
      `insert into championship_private.certification_plan_operators
        select $1,$2,permission from unnest(array['managePlan','manageOpportunities','manageEligibility','certify']) permission`,
      [planId, fixture.actor],
    );
  }
  await db.query(
    `insert into championship_private.certification_plan_targets values($1,'season',$2)`,
    [planId, fixture.scope],
  );
  await db.query(
    `insert into championship_private.certification_roster select $1,college_id,true,true from unnest($2::uuid[]) college_id`,
    [planId, fixture.colleges],
  );
  await db.query(
    `insert into championship_private.certification_plan_slots values($1,'season',$2,1,true)`,
    [planId, fixture.scopeId],
  );
  return planId;
}

async function fixture(db, actor, { sports = false, award = true, officialColleges } = {}) {
  const official = Boolean(officialColleges);
  assert(
    !official || (!sports && !award),
    'Official synthetic fixture is an academic no-award scope',
  );
  const {
    rows: [catalog],
  } = await db.query(`select
    (select id from public.sports where slug='demo-basketball' and is_demo) sport,
    (select id from public.competition_series where slug='demo-sports-festival' and is_demo) series,
    (select array_agg(id order by slug desc) from public.colleges where slug in ('shaw','muse') and is_demo) colleges`);
  assert.equal(catalog.colleges.length, 2);
  const sample = {
    seasonId: id(),
    awardCompetitionId: id(),
    scopeId: id(),
    ruleId: id(),
    colleges: officialColleges ?? catalog.colleges,
    official,
    actor,
    edition: sports ? id() : null,
    division: sports ? id() : null,
    match: sports ? id() : null,
  };
  const domain = sports ? 'sports' : 'academic';
  const slug = 'p44-' + id();
  sample.scope = { kind: 'season', seasonId: sample.seasonId };
  await commit(
    db,
    actor,
    async () => {
      await db.query(
        `insert into public.seasons(id,name,starts_at,ends_at,is_demo) values($1,$2,now(),now()+interval '365 days',$3)`,
        [sample.seasonId, 'Synthetic certification ' + slug, !official],
      );
      if (sports) {
        await db.query(
          `insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
        values($1,$2,$3,$4,'Synthetic certification','模拟测试','published',now(),true)`,
          [sample.edition, sample.seasonId, catalog.series, slug],
        );
        await db.query(
          `insert into public.competition_sports(id,competition_id,sport_id,division_key) values($1,$2,$3,$4)`,
          [sample.division, sample.edition, catalog.sport, slug],
        );
        await db.query(
          `insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,min_score,max_score,
        allow_ties,allow_provisional,allow_final,approval_ref,is_active) values($1,$2,1,'integer_pair','Synthetic',0,9,true,false,true,'Synthetic',true)`,
          [catalog.sport, slug],
        );
        await db.query(
          `insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
        scheduled_at,status,visibility,published_at,is_demo) values($1,$2,$3,$4,$5,$6,now(),'completed','published',now(),true)`,
          [sample.match, sample.edition, sample.division, slug, ...sample.colleges],
        );
      }
      await db.query(
        `insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
      values($1,$2,$3,$4,1,1,true)`,
        [sample.ruleId, sample.seasonId, domain, slug],
      );
      await db.query('insert into championship_private.placement_values values($1,1,100.000001)', [
        sample.ruleId,
      ]);
      await db.query(
        `update championship_private.rule_releases set status='approved',approval_ref='Synthetic',approved_by=auth.uid() where id=$1`,
        [sample.ruleId],
      );
      await db.query("update championship_private.rule_releases set status='active' where id=$1", [
        sample.ruleId,
      ]);
      await db.query(
        `insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,academic_key,academic_title,eligibility,outcome_status)
      values($1,$2,$3,$4,$5,$6,'eligible','completed')`,
        [
          sample.awardCompetitionId,
          sample.seasonId,
          domain,
          sample.edition,
          sports ? null : slug,
          sports ? null : 'Synthetic academic certification',
        ],
      );
      await db.query(
        `insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
      values($1,$2,$3,$4,$5,$6,'synthetic-certification')`,
        [
          sample.scopeId,
          sample.awardCompetitionId,
          sample.seasonId,
          domain,
          sample.ruleId,
          sample.division,
        ],
      );
      await db.query(
        `insert into championship_private.scope_publication_policy(scope_id,reviewer_policy,basis,required_match_ids)
        values($1,$2,$3,$4)`,
        [
          sample.scopeId,
          official ? 'independent' : 'demo_same_admin',
          sports ? 'decisive_match' : 'academic',
          sports ? [sample.match] : [],
        ],
      );
      await db.query(
        `insert into championship_private.award_eligibility select $1,college_id,'eligible' from unnest($2::uuid[]) college_id`,
        [sample.scopeId, sample.colleges],
      );
      await db.query('insert into championship_private.award_slots values($1,$2,1)', [
        sample.scopeId,
        sample.ruleId,
      ]);
      sample.planId = await planDraft(db, sample, 1);
    },
    false,
  );
  sample.payload = (college = sample.colleges[0]) => ({
    scopeId: sample.scopeId,
    outcome: {
      placement: 1,
      collegeIds: [college],
      rationale: 'Synthetic result',
      evidence: sports
        ? [{ matchId: sample.match, revisionNo: 2 }]
        : { description: 'Reviewed synthetic placement', sourceRef: 'Synthetic reference' },
    },
  });
  const call = (name, input) => commit(db, actor, () => command(db, name, input));
  await call(rpc.planApprove, { id: sample.planId, reason: 'Synthetic plan' });
  await call(rpc.planActivate, {
    id: sample.planId,
    expectedActivePlanId: null,
    reason: 'Synthetic plan',
  });
  if (sports) {
    await call(rpc.score, {
      matchId: sample.match,
      expectedMatchVersion: 1,
      expectedResultVersion: 0,
      kind: 'draft',
      homeScore: 4,
      awayScore: 2,
    });
    await call(rpc.final, {
      matchId: sample.match,
      expectedMatchVersion: 1,
      expectedResultVersion: 1,
      revisionNo: 1,
    });
  }
  if (award)
    sample.group = await call(rpc.publish, version(await reviewed(call, sample.payload())));
  return sample;
}

const params = (fixture, readiness) => ({
  scope: fixture.scope,
  expectedPlanId: fixture.planId,
  expectedReviewToken: readiness.reviewToken,
});
const reverse = (fixture) => ({
  groupId: fixture.group.groupId,
  expectedGroupVersion: 1,
  reason: 'Synthetic reversal',
});
const disposition = (fixture, state, expectedDispositionId = null) => ({
  scopeId: fixture.scopeId,
  placement: 1,
  state,
  expectedDispositionId,
  reason: 'Synthetic opportunity decision',
});

async function retireFixtures(db, actor, fixtures) {
  for (const sample of fixtures) {
    await commit(
      db,
      actor,
      async () => {
        if (sample.edition)
          await db.query('select public.archive_competition($1,$2)', [
            id(),
            {
              id: sample.edition,
              expectedVersion: 1,
              reason: 'Archive synthetic certification test edition',
            },
          ]);
        await db.query(
          "update championship_private.rule_releases set status='retired' where id=$1 and status='active'",
          [sample.ruleId],
        );
      },
      false,
    );
  }
}

test('Phase 4.4 real local Auth and certification Data API', { timeout: 60000 }, async () => {
  const admin = sdk(),
    student = sdk(),
    guest = sdk(),
    db = connection();
  const adminId = ok(
    await admin.auth.signInWithPassword({
      email: process.env.COLLEGE_CUP_LOCAL_ADMIN_EMAIL,
      password: process.env.COLLEGE_CUP_LOCAL_ADMIN_PASSWORD,
    }),
  ).user.id;
  await db.connect();
  let sample;
  try {
    sample = await fixture(db, adminId);
    const email = 'p44-' + id() + '@example.test';
    const signup = ok(await student.auth.signUp({ email, password: 'Aa9!' + id() }));
    if (!signup.session) await confirmEmail(student, email);
    assert((await guest.rpc(rpc.snapshots, { p_filters: { scope: sample.scope } })).error);
    assert.equal(
      (await student.rpc(rpc.readiness, { p_filters: sample.scope })).error?.code,
      'PT403',
    );
    const view = ok(await student.rpc(rpc.standings, { p_filters: sample.scope }));
    assert.equal(view.status, 'ready');
    assert.equal(view.rows[0].postedPoints, '100.000001');
    assert.equal(view.rows[0].rank, null);
    const ready = ok(await admin.rpc(rpc.readiness, { p_filters: sample.scope }));
    const request = { p_request_id: id(), p_input: params(sample, ready) };
    const initial = ok(await admin.rpc(rpc.certify, request));
    assert.deepEqual(ok(await admin.rpc(rpc.certify, request)), initial);
    assert.equal(initial.status, 'certified');
    assert.equal(initial.rows[0].rank, 1);
    assert.deepEqual(initial.championCollegeIds, [sample.colleges[0]]);
    const snapshotId = initial.certification.id;
    assert.deepEqual(ok(await student.rpc(rpc.snapshot, { p_id: snapshotId })), initial);
    assert(
      (await student.schema('championship_private').from('standings_certifications').select())
        .error,
    );
    ok(await admin.rpc(rpc.reverse, { p_request_id: id(), p_input: reverse(sample) }));
    const current = ok(await student.rpc(rpc.standings, { p_filters: sample.scope }));
    assert.equal(current.status, 'pending');
    assert.equal(current.staleCertificationId, snapshotId);
    assert.deepEqual(ok(await student.rpc(rpc.snapshot, { p_id: snapshotId })), initial);
  } finally {
    await retireFixtures(db, adminId, sample ? [sample] : []);
    await db.end();
    await Promise.allSettled([admin.auth.signOut(), student.auth.signOut()]);
  }
});

const historyUrl = process.env.COLLEGE_CUP_CERTIFICATION_HISTORY_URL;

test(
  'Phase 4.4 official historical visibility via isolated real Auth and Data API',
  { timeout: 60000, skip: !historyUrl && 'Requires the disposable history stack' },
  async () => {
    const url = new URL(historyUrl);
    const database = process.env.COLLEGE_CUP_CERTIFICATION_HISTORY_DATABASE;
    const key = process.env.COLLEGE_CUP_CERTIFICATION_HISTORY_PUBLIC_KEY;
    assert(url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port !== '54321');
    assert.match(database ?? '', /^cc_p44_history_[a-f0-9]{32}$/);
    assert(key, 'Provide the disposable stack public key');
    const admin = sdk(url.href, key);
    const student = sdk(url.href, key);
    const organizer = sdk(url.href, key);
    const guest = sdk(url.href, key);
    const db = connection(database);
    await db.connect();
    try {
      assert.equal((await db.query('select current_database() name')).rows[0].name, database);
      const signedUp = await Promise.all(
        [admin, student, organizer].map(async (client) => {
          const email = 'p44-history-' + id() + '@example.test';
          const result = ok(await client.auth.signUp({ email, password: 'Aa9!' + id() }));
          assert(result.session, 'The disposable Auth service must auto-confirm its test users');
          return { id: result.user.id, email };
        }),
      );
      const [adminUser, studentUser, organizerUser] = signedUp;
      const usersInFixture = await db.query(
        'select count(*)::int n from auth.users where (id,email) in (($1,$2),($3,$4),($5,$6))',
        signedUp.flatMap((user) => [user.id, user.email]),
      );
      assert.equal(
        usersInFixture.rows[0].n,
        3,
        'Auth and SQL must use the same disposable database',
      );
      await db.query(
        "update public.profiles set role=case id when $1 then 'administrator'::public.app_role else 'organizer' end where id in ($1,$2)",
        [adminUser.id, organizerUser.id],
      );
      const { rows: profiles } = await db.query(
        'select id,role from public.profiles where id=any($1::uuid[])',
        [signedUp.map((user) => user.id)],
      );
      const roles = new Map(profiles.map(({ id: profileId, role }) => [profileId, role]));
      assert.equal(roles.get(adminUser.id), 'administrator');
      assert.equal(roles.get(organizerUser.id), 'organizer');
      assert.equal(roles.get(studentUser.id), 'student');
      const colleges = [id(), id()];
      await db.query(
        "insert into public.colleges(id,slug,name_en,name_zh) select c,'synthetic-'||c,'Synthetic college','模拟书院' from unnest($1::uuid[]) c",
        [colleges],
      );
      const sample = await fixture(db, adminUser.id, { award: false, officialColleges: colleges });
      const write = async (name, p_input) =>
        ok(await admin.rpc(name, { p_request_id: id(), p_input }));
      const certify = async () => {
        const readiness = ok(await admin.rpc(rpc.readiness, { p_filters: sample.scope }));
        assert.equal(readiness.canCertify, true);
        return write(rpc.certify, params(sample, readiness));
      };
      await write(rpc.close, disposition(sample, 'noAward'));
      const first = await certify();
      assert.equal(first.isDemo, false);
      assert.equal(first.status, 'certified');
      const firstId = first.certification.id;
      const readHistory = (client, p_id) => client.rpc(rpc.snapshot, { p_id });
      const listHistory = (client) =>
        client.rpc(rpc.snapshots, { p_filters: { scope: sample.scope } });
      assert.deepEqual(ok(await readHistory(admin, firstId)), first);
      assert.equal(ok(await listHistory(admin)).items[0].id, firstId);
      assert.equal((await readHistory(guest, firstId)).error?.code, '42501');
      assert.equal((await listHistory(guest)).error?.code, '42501');
      for (const client of [student, organizer]) {
        assert.equal(ok(await readHistory(client, firstId)), null);
        assert.equal((await listHistory(client)).error?.code, 'PT403');
      }

      await write(rpc.eligibility, {
        scope: sample.scope,
        collegeId: colleges[0],
        participationEligible: true,
        rankingEligible: false,
        expectedDecisionId: null,
        reason: 'Synthetic ranking exclusion',
      });
      const second = await certify();
      assert.equal(second.certification.previousCertificationId, firstId);
      const previous = ok(await readHistory(admin, firstId));
      assert.deepEqual(previous, first);
      for (const client of [student, organizer]) {
        assert.equal(ok(await readHistory(client, firstId)), null);
      }
      const list = ok(await listHistory(admin));
      assert.deepEqual(
        list.items.map((item) => item.id),
        [second.certification.id, firstId],
      );
      assert.deepEqual(Object.keys(list.items[0]).sort(), [
        'id',
        'planId',
        'planVersion',
        'previousCertificationId',
        'publishedAt',
      ]);
      assert.deepEqual(Object.keys(previous).sort(), [
        'certification',
        'championCollegeIds',
        'isDemo',
        'outstandingReviewCount',
        'planId',
        'planVersion',
        'requiredCount',
        'resolvedCount',
        'rows',
        'scope',
        'staleCertificationId',
        'status',
        'unclassifiedPostingCount',
        'updatedAt',
      ]);
      assert.deepEqual(Object.keys(previous.rows[0]).sort(), [
        'certifiedPoints',
        'college',
        'eligibility',
        'participationEligible',
        'pointsState',
        'postedPoints',
        'rank',
        'rankingEligible',
      ]);
      assert.deepEqual(Object.keys(previous.certification).sort(), [
        'id',
        'previousCertificationId',
        'publishedAt',
      ]);
      assert(!JSON.stringify({ previous, list }).includes(adminUser.id));
      assert(
        (await admin.schema('championship_private').from('standings_certifications').select())
          .error,
      );
      const {
        rows: [persisted],
      } = await db.query(
        'select snapshot,published_by,audit_id,basis from championship_private.standings_certifications where id=$1',
        [firstId],
      );
      assert.deepEqual(persisted.snapshot, first);
      assert.equal(persisted.published_by, adminUser.id);
      assert(persisted.audit_id && persisted.basis);
      assert.equal(
        (
          await db.query(
            'select count(*)::int n from championship_private.award_ledger l join championship_private.award_scopes s on s.id=l.scope_id where s.season_id=$1',
            [sample.seasonId],
          )
        ).rows[0].n,
        0,
        'The historical fixture publishes no awards',
      );
    } finally {
      await Promise.allSettled([
        admin.auth.signOut(),
        student.auth.signOut(),
        organizer.auth.signOut(),
      ]);
      await db.end();
    }
  },
);

test('Phase 4.4 real overlapping PostgreSQL transactions', { timeout: 120000 }, async (t) => {
  const operator = connection(),
    first = connection(),
    second = connection();
  const actors = [id(), id()],
    samples = [];
  await Promise.all([operator.connect(), first.connect(), second.connect()]);
  const call = (name, input) => commit(first, actors[0], () => command(first, name, input));
  const setup = async (options) => {
    const sample = await fixture(operator, actors[0], options);
    samples.push(sample);
    return sample;
  };
  const ready = async (sample) =>
    params(sample, await commit(first, actors[0], () => read(first, rpc.readiness, sample.scope)));
  async function race(winner, loser, expected, sameActor = false) {
    await begin(first, actors[0]);
    try {
      const initial = await winner(first);
      const {
        rows: [winnerBackend],
      } = await first.query('select pg_backend_pid() pid');
      await begin(second, sameActor ? actors[0] : actors[1]);
      const {
        rows: [backend],
      } = await second.query('select pg_backend_pid() pid');
      const waiting = loser(second).then(
        (data) => ({ data }),
        (error) => ({ error }),
      );
      let blocked = false;
      for (let i = 0; i < 100; i += 1) {
        const {
          rows: [observed],
        } = await operator.query('select $2::int=any(pg_blocking_pids($1)) waiting', [
          backend.pid,
          winnerBackend.pid,
        ]);
        if (observed.waiting) {
          blocked = true;
          break;
        }
        await delay(25);
      }
      assert(blocked, 'separate contender must wait on a real PostgreSQL lock');
      await first.query('commit');
      const result = await waiting;
      if (expected) {
        assert.equal(result.error?.code, expected, result.error?.message);
        await second.query('rollback');
      } else {
        assert.ifError(result.error);
        assert.deepEqual(result.data, initial);
        await second.query('commit');
      }
    } finally {
      await first.query('rollback');
      await second.query('rollback');
    }
  }
  try {
    await operator.query(
      `insert into auth.users(id,email,email_confirmed_at)
      select a,'p44-race-'||a||'@example.test',now() from unnest($1::uuid[]) a`,
      [actors],
    );
    await operator.query(
      "update public.profiles set role='administrator' where id=any($1::uuid[])",
      [actors],
    );
    const certify = (input, request) => (db) => command(db, rpc.certify, input, request);
    await t.test('match correction commits before the certification reread', async () => {
      const s = await setup({ sports: true }),
        input = await ready(s);
      await race(
        (db) =>
          command(db, rpc.correct, {
            matchId: s.match,
            expectedMatchVersion: 1,
            expectedResultVersion: 2,
            homeScore: 2,
            awayScore: 4,
            reason: 'Synthetic competing correction',
          }),
        certify(input),
        'PT409',
      );
    });
    await t.test('academic evidence approval commits before certification', async () => {
      const s = await setup(),
        draft = await call(rpc.evidenceDraft, {
          groupId: s.group.groupId,
          outcome: s.payload().outcome,
        }),
        input = await ready(s);
      await race(
        (db) =>
          command(db, rpc.evidenceApprove, {
            id: draft.id,
            reason: 'Synthetic successor approval',
          }),
        certify(input),
        'PT409',
      );
    });
    await t.test('award reversal commits before certification', async () => {
      const s = await setup(),
        input = await ready(s);
      await race((db) => command(db, rpc.reverse, reverse(s)), certify(input), 'PT409');
    });
    await t.test('award replacement commits before certification', async () => {
      const s = await setup(),
        replacement = await reviewed(call, {
          ...s.payload(s.colleges[1]),
          replacesGroupId: s.group.groupId,
        }),
        input = await ready(s);
      await race(
        (db) =>
          command(db, rpc.replace, {
            ...version(replacement),
            expectedGroupVersion: 1,
            reason: 'Synthetic competing replacement',
          }),
        certify(input),
        'PT409',
      );
    });
    await t.test('opportunity closure commits before certification', async () => {
      const s = await setup({ award: false }),
        input = await ready(s);
      await race(
        (db) => command(db, rpc.close, disposition(s, 'noAward')),
        certify(input),
        'PT409',
      );
      assert.equal((await call(rpc.certify, await ready(s))).championCollegeIds.length, 0);
    });
    await t.test('successor plan activation commits before certification', async () => {
      const s = await setup(),
        successor = await commit(operator, actors[0], () => planDraft(operator, s, 2), false);
      await call(rpc.planApprove, { id: successor, reason: 'Synthetic successor plan' });
      const input = await ready(s);
      await race(
        (db) =>
          command(db, rpc.planActivate, {
            id: successor,
            expectedActivePlanId: s.planId,
            reason: 'Synthetic successor',
          }),
        certify(input),
        'PT409',
      );
    });
    await t.test('concurrent activations reject the stale expected plan', async () => {
      const s = await setup();
      const [older, higher] = await commit(
        operator,
        actors[0],
        async () => [await planDraft(operator, s, 2), await planDraft(operator, s, 3)],
        false,
      );
      for (const planId of [older, higher]) {
        await call(rpc.planApprove, { id: planId, reason: 'Synthetic approved successor' });
      }
      const activate = (planId, expectedActivePlanId) => ({
        id: planId,
        expectedActivePlanId,
        reason: 'Synthetic concurrent activation',
      });
      await race(
        (db) => command(db, rpc.planActivate, activate(higher, s.planId)),
        (db) => command(db, rpc.planActivate, activate(older, s.planId)),
        'PT409',
      );
      await assert.rejects(call(rpc.planActivate, activate(older, higher)), { code: 'PT409' });
      const {
        rows: [active],
      } = await operator.query(
        "select id,version from championship_private.certification_plans where season_id=$1 and status='active'",
        [s.seasonId],
      );
      assert.deepEqual(active, { id: higher, version: 3 });
    });
    await t.test(
      'repeatable-read certification fails before concurrent reversal or any writes',
      async () => {
        const s = await setup();
        const input = await ready(s);
        const rejectedRequest = id();
        await begin(second, actors[1], true, true);
        try {
          assert.equal(
            (await read(second, rpc.readiness, s.scope)).reviewToken,
            input.expectedReviewToken,
          );
          await begin(first, actors[0]);
          await command(first, rpc.reverse, reverse(s));
          await assert.rejects(certify(input, rejectedRequest)(second), {
            code: 'PT422',
            message: 'Certification requires READ COMMITTED',
          });
          await first.query('commit');
        } finally {
          await first.query('rollback');
          await second.query('rollback');
        }
        const staleRequest = id();
        await assert.rejects(
          commit(second, actors[1], () => certify(input, staleRequest)(second)),
          { code: 'PT409' },
        );
        const {
          rows: [effects],
        } = await operator.query(
          'select exists(select 1 from public.admin_audit_log where request_id=any($1::uuid[])) receipt, ' +
            'exists(select 1 from championship_private.standings_certifications where season_id=$2) release, ' +
            'exists(select 1 from championship_private.current_standings_certifications where season_id=$2) pointer',
          [[rejectedRequest, staleRequest], s.seasonId],
        );
        assert.deepEqual(effects, { receipt: false, release: false, pointer: false });
      },
    );
    await t.test('concurrent administrators cannot publish the same basis twice', async () => {
      const input = await ready(await setup());
      await race(certify(input), certify(input), 'PT409');
    });
    await t.test('concurrent exact retries return one snapshot', async () => {
      const input = await ready(await setup()),
        request = id();
      await race(certify(input, request), certify(input, request), null, true);
    });
    await t.test('concurrent changed-payload retry conflicts', async () => {
      const input = await ready(await setup()),
        request = id();
      await race(
        certify(input, request),
        certify({ ...input, expectedReviewToken: '1'.repeat(64) }, request),
        'PT409',
        true,
      );
    });
    await t.test('waiting administrator is denied after demotion', async () => {
      const input = await ready(await setup());
      const {
        rows: [profile],
      } = await operator.query('select version from public.profiles where id=$1', [actors[1]]);
      await race(
        (db) =>
          db.query(
            "select public.update_user_role($1,$2,$3,'student','Synthetic competing demotion')",
            [actors[1], profile.version, id()],
          ),
        certify(input),
        'PT403',
      );
    });
  } finally {
    await retireFixtures(operator, actors[0], samples);
    await operator.query(
      "update public.profiles set role='student' where id=any($1::uuid[]) and role='administrator'",
      [actors],
    );
    await Promise.all([operator.end(), first.end(), second.end()]);
  }
});
