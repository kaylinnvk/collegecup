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
const endpoint = 'http://127.0.0.1:54321';
const publicKey = process.env.COLLEGE_CUP_LOCAL_PUBLIC_KEY;
const password = process.env.COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD;
const port = Number(process.env.COLLEGE_CUP_LOCAL_DB_TEST_PORT ?? 54322);
const rpc = {
  create: 'create_championship_award_draft',
  edit: 'update_championship_award_draft',
  submit: 'submit_championship_award_draft',
  review: 'review_championship_award_outcome',
  publish: 'publish_championship_award',
  reverse: 'reverse_championship_award',
  replace: 'replace_championship_award',
  score: 'save_match_score',
  final: 'publish_match_result',
  correct: 'correct_match_result',
  evidenceDraft: 'create_championship_academic_evidence_draft',
  evidenceApprove: 'approve_championship_academic_evidence_version',
  reconcile: 'reconcile_championship_award',
};
const id = () => crypto.randomUUID();
const version = (c) => ({ id: c.id, expectedVersion: c.version });
const approve = (c) => ({
  ...version(c),
  decision: 'approve',
  reason: 'Synthetic approved outcome',
});
const reverse = (g) => ({
  groupId: g.groupId,
  expectedGroupVersion: g.groupVersion,
  reason: 'Synthetic full reversal',
});
const reviewInput = (row, decision = 'confirm') => ({
  groupId: row.groupId,
  expectedToken: row.expectedToken,
  decision,
  reason: 'Synthetic reconciliation review',
});

async function advanceAcademic(call, group, outcome) {
  const draft = await call(rpc.evidenceDraft, { groupId: group.groupId, outcome });
  return call(rpc.evidenceApprove, { id: draft.id, reason: 'Synthetic evidence approval' });
}

function connection() {
  assert(password, 'Provide the local database password');
  assert(Number.isInteger(port) && port > 0 && port < 65536);
  return new Client({
    host: '127.0.0.1',
    port,
    database: 'postgres',
    user: 'postgres',
    password,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
  });
}

function sdk() {
  assert(
    publicKey?.startsWith('sb_publishable_') ||
      (publicKey &&
        JSON.parse(Buffer.from(publicKey.split('.')[1], 'base64url').toString()).role === 'anon'),
  );
  return createClient(endpoint, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function ok(result) {
  assert.equal(result.error?.code ?? result.error?.name ?? null, null);
  return result.data;
}

async function beginActor(db, actor, asApiRole = true) {
  await db.query('begin');
  if (asApiRole) await db.query('set local role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
}

async function command(db, name, input, request = id()) {
  assert(Object.values(rpc).includes(name));
  return (await db.query(`select public.${name}($1,$2) as reply`, [request, input])).rows[0].reply;
}

async function committed(db, actor, work, asApiRole = true) {
  await beginActor(db, actor, asApiRole);
  try {
    const result = await work();
    await db.query('commit');
    return result;
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}

async function prepare(call, input) {
  const draft = await call(rpc.create, input);
  const submitted = await call(rpc.submit, version(draft));
  return call(rpc.review, approve(submitted));
}

async function demo(db, actor) {
  const {
    rows: [catalog],
  } = await db.query(`select y.id season,
    (select id from public.sports where slug='demo-basketball') sport,
    (select id from public.competition_series where slug='demo-sports-festival') series,
    (select jsonb_object_agg(slug,id) from public.colleges where is_demo and slug in ('shaw','muse','ling')) colleges
    from public.seasons y where y.name='Demo 2026' and y.is_demo`);
  assert.equal(Object.keys(catalog.colleges).length, 3);
  const tag = 'p42-' + id();
  const academicRule = id(),
    sportsRule = id(),
    academic = id(),
    sports = id();
  const match = id(),
    edition = id(),
    division = id();
  const scopes = Object.fromEntries(
    [
      'api',
      'exclusive',
      'shared',
      'retry',
      'reversal',
      'replace',
      'demote',
      'retire',
      'sports',
      'recapi',
      'recconf',
      'recreverse',
      'recreplace',
      'recretry',
      'recmismatch',
      'recdemote',
    ].map((key) => [key, id()]),
  );
  await committed(
    db,
    actor,
    async () => {
      await db.query(
        `insert into championship_private.rule_releases(id,season_id,domain,rule_key,version,max_tie_size,contributes_to_overall)
      values ($1,$3,'academic',$4,1,3,true),($2,$3,'sports',$4,1,3,true)`,
        [academicRule, sportsRule, catalog.season, tag],
      );
      await db.query(
        `insert into championship_private.placement_values select rule,place,points from unnest($1::uuid[]) rule
      cross join (values(1,100.000000),(2,80.000000),(3,12.000000),(4,9.000002),(5,0.000000)) amounts(place,points)`,
        [[academicRule, sportsRule]],
      );
      await db.query(
        `update championship_private.rule_releases set status='approved',approval_ref='Synthetic local award verification',
      approved_by=auth.uid() where id=any($1::uuid[])`,
        [[academicRule, sportsRule]],
      );
      await db.query(
        "update championship_private.rule_releases set status='active' where id=any($1::uuid[])",
        [[academicRule, sportsRule]],
      );
      await db.query(
        `insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,status,published_at,is_demo)
       values ($1,$2,$3,$4,'Synthetic award verification','模拟测试','published',now(),true)`,
        [edition, catalog.season, catalog.series, tag],
      );
      await db.query(
        `insert into public.competition_sports(id,competition_id,sport_id,division_key) values ($1,$2,$3,$4)`,
        [division, edition, catalog.sport, tag],
      );
      await db.query(
        `insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,min_score,max_score,
      allow_ties,allow_provisional,allow_final,approval_ref,is_active) values($1,$2,1,'integer_pair','Synthetic',0,9,true,false,true,
      'Synthetic local award verification',true)`,
        [catalog.sport, tag],
      );
      await db.query(
        `insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,away_college_id,
      scheduled_at,status,visibility,published_at,is_demo) select $1,$2,$3,$4,$5,$6,starts_at+interval '4 days','completed','published',now(),true
      from public.seasons where id=$7`,
        [
          match,
          edition,
          division,
          tag,
          catalog.colleges.shaw,
          catalog.colleges.muse,
          catalog.season,
        ],
      );
      await db.query(
        `insert into championship_private.award_competitions(id,season_id,domain,sports_edition_id,academic_key,academic_title,
      eligibility,outcome_status) values ($1,$3,'academic',null,$4,'Synthetic local contest','eligible','completed'),
      ($2,$3,'sports',$5,null,null,'eligible','completed')`,
        [academic, sports, catalog.season, tag, edition],
      );
      for (const [label, scope] of Object.entries(scopes)) {
        const sport = label === 'sports';
        await db.query(
          `insert into championship_private.award_scopes(id,competition_id,season_id,domain,rule_release_id,competition_sport_id,category_key)
        values ($1,$2,$3,$4,$5,$6,$7)`,
          [
            scope,
            sport ? sports : academic,
            catalog.season,
            sport ? 'sports' : 'academic',
            sport ? sportsRule : academicRule,
            sport ? division : null,
            label,
          ],
        );
        await db.query(
          `insert into championship_private.scope_publication_policy(scope_id,reviewer_policy,basis,required_match_ids)
        values ($1,'demo_same_admin',$2,$3)`,
          [scope, sport ? 'decisive_match' : 'academic', sport ? [match] : []],
        );
        await db.query(
          `insert into championship_private.award_eligibility select $1,college,'eligible' from unnest($2::uuid[]) college`,
          [scope, Object.values(catalog.colleges)],
        );
        await db.query(
          `insert into championship_private.award_slots select $1,$2,placement from championship_private.placement_values
        where rule_release_id=$2`,
          [scope, sport ? sportsRule : academicRule],
        );
      }
    },
    false,
  );
  await committed(db, actor, async () => {
    await command(db, rpc.score, {
      matchId: match,
      expectedMatchVersion: 1,
      expectedResultVersion: 0,
      kind: 'draft',
      homeScore: 4,
      awayScore: 1,
    });
    await command(db, rpc.final, {
      matchId: match,
      expectedMatchVersion: 1,
      expectedResultVersion: 1,
      revisionNo: 1,
    });
  });
  return {
    scopes,
    academicRule,
    match,
    edition,
    input(label, placement, slugs, replacesGroupId) {
      return {
        scopeId: scopes[label],
        ...(replacesGroupId ? { replacesGroupId } : {}),
        outcome: {
          placement,
          collegeIds: slugs.map((slug) => catalog.colleges[slug]),
          rationale: 'Synthetic verification',
          evidence:
            label === 'sports'
              ? [{ matchId: match, revisionNo: 2 }]
              : {
                  description: 'Synthetic judged outcome',
                  sourceRef: 'Synthetic decision record',
                  sha256: 'b'.repeat(64),
                },
        },
      };
    },
  };
}

async function archiveDemo(db, actor, fixture) {
  if (!fixture) return;
  await committed(db, actor, async () => {
    await db.query('select public.archive_competition($1,$2)', [
      id(),
      {
        id: fixture.edition,
        expectedVersion: 1,
        reason: 'Archive synthetic award verification edition',
      },
    ]);
  });
  await committed(
    db,
    actor,
    async () => {
      await db.query(
        "update championship_private.rule_releases set status='retired' where id in (select distinct rule_release_id from championship_private.award_scopes where id=any($1::uuid[])) and status='active'",
        [Object.values(fixture.scopes)],
      );
    },
    false,
  );
}

test('Phase 4.2–4.3 local Supabase Auth and award Data API', { timeout: 90000 }, async () => {
  const admin = sdk(),
    student = sdk(),
    guest = sdk(),
    operator = connection();
  const login = ok(
    await admin.auth.signInWithPassword({
      email: process.env.COLLEGE_CUP_LOCAL_ADMIN_EMAIL,
      password: process.env.COLLEGE_CUP_LOCAL_ADMIN_PASSWORD,
    }),
  );
  const actor = login.user.id;
  await operator.connect();
  let fixture;
  let disposable;
  try {
    fixture = await demo(operator, actor);
    const email = `p42-award-${id()}@example.test`;
    const signup = ok(await student.auth.signUp({ email, password: `Cc!9${id()}` }));
    disposable = signup.user.id;
    if (!signup.session) await confirmEmail(student, email);
    const input = fixture.input('api', 2, ['shaw', 'muse', 'ling']);
    assert((await guest.rpc(rpc.create, { p_request_id: id(), p_input: input })).error);
    assert.equal(
      (await student.rpc(rpc.create, { p_request_id: id(), p_input: input })).error?.code,
      'PT403',
    );
    assert((await admin.schema('championship_private').from('award_ledger').select()).error);
    const call = async (name, p_input, p_request_id = id()) =>
      ok(await admin.rpc(name, { p_request_id, p_input }));
    const calculated = ok(await admin.rpc('calculate_championship_award', { p_filters: input }));
    assert.deepEqual(calculated.occupiedPositions, [2, 3, 4]);
    assert(calculated.credits.every((credit) => credit.points === '33.666667'));
    assert.equal(calculated.roundingResidual, '0.000001');
    const approved = await prepare(call, input);
    const request = id();
    const posted = await call(rpc.publish, version(approved), request);
    assert.deepEqual(await call(rpc.publish, version(approved), request), posted);
    assert.equal(
      (
        await admin.rpc(rpc.publish, {
          p_request_id: request,
          p_input: { ...version(approved), expectedVersion: 99 },
        })
      ).error?.code,
      'PT409',
    );
    const candidate = ok(
      await admin.rpc('read_championship_award_candidate', { p_id: approved.id }),
    );
    assert.equal(candidate.state, 'published');
    const replaced = await prepare(call, fixture.input('api', 2, ['muse'], posted.groupId));
    const replacement = await call(rpc.replace, {
      ...version(replaced),
      expectedGroupVersion: 1,
      reason: 'Synthetic replacement',
    });
    assert.equal(replacement.reversedEntryIds.length, 3);
    const requestReverse = id();
    const snapshot = await call(rpc.reverse, reverse(replacement), requestReverse);
    assert.deepEqual(await call(rpc.reverse, reverse(replacement), requestReverse), snapshot);
    const queue = 'list_championship_reconciliation_cases';
    assert((await guest.rpc(queue, { p_filters: {} })).error);
    assert.equal((await student.rpc(queue, { p_filters: {} })).error?.code, 'PT403');
    const reviewPlacement = fixture.input('recapi', 1, ['shaw']);
    const reviewGroup = await call(rpc.publish, version(await prepare(call, reviewPlacement)));
    const caseFor = async () =>
      ok(await admin.rpc(queue, { p_filters: { groupId: reviewGroup.groupId, status: 'all' } }))
        .items[0];
    assert.equal((await caseFor()).status, 'current');
    const draft = await call(rpc.evidenceDraft, {
      groupId: reviewGroup.groupId,
      outcome: reviewPlacement.outcome,
    });
    assert.equal((await caseFor()).status, 'current');
    await call(rpc.evidenceApprove, { id: draft.id, reason: 'Synthetic review' });
    const outdated = await caseFor();
    assert.deepEqual(outdated.reasonCodes, ['academic_evidence_superseded']);
    assert.equal(outdated.currentEvidence.versionId, draft.id);
    const profile = await operator.query('select version from public.profiles where id=$1', [
      disposable,
    ]);
    const changeRole = async (role, expectedVersion) =>
      ok(
        await admin.rpc('update_user_role', {
          p_id: disposable,
          p_expected_version: expectedVersion,
          p_request_id: id(),
          p_role: role,
          p_reason: 'Disposable award API verification',
        }),
      );
    const promoted = await changeRole('administrator', profile.rows[0].version);
    const otherRequest = id();
    const otherParams = { p_request_id: otherRequest, p_input: fixture.input('api', 5, ['shaw']) };
    ok(await student.rpc(rpc.create, otherParams));
    const confirmParams = { p_request_id: id(), p_input: reviewInput(outdated) };
    const decision = ok(await student.rpc(rpc.reconcile, confirmParams));
    assert.equal(decision.batchId, null);
    assert.deepEqual(ok(await student.rpc(rpc.reconcile, confirmParams)), decision);
    assert.equal((await caseFor()).status, 'resolved');
    await changeRole('student', promoted.version);
    assert.equal((await student.rpc(rpc.create, otherParams)).error?.code, 'PT403');
    assert.equal((await student.rpc(rpc.reconcile, confirmParams)).error?.code, 'PT403');
  } finally {
    if (disposable)
      await operator.query(
        "update public.profiles set role='student' where id=$1 and role='administrator'",
        [disposable],
      );
    await archiveDemo(operator, actor, fixture);
    await operator.end();
    await Promise.allSettled([admin.auth.signOut(), student.auth.signOut()]);
  }
});

test('Phase 4.2–4.3 real concurrent PostgreSQL operations', { timeout: 120000 }, async (t) => {
  const operator = connection(),
    first = connection(),
    second = connection();
  const actors = [id(), id()];
  let fixture;
  await Promise.all([operator.connect(), first.connect(), second.connect()]);
  async function call(name, input, request = id()) {
    return committed(first, actors[0], () => command(first, name, input, request));
  }
  async function pair(
    holder,
    contender,
    expectedCode,
    holderIsOwner = false,
    contenderActor = actors[1],
  ) {
    await beginActor(first, actors[0], !holderIsOwner);
    try {
      const winner = await holder(first);
      await beginActor(second, contenderActor);
      const pid = (await second.query('select pg_backend_pid() pid')).rows[0].pid;
      const pending = contender(second).then(
        (data) => ({ data }),
        (error) => ({ error }),
      );
      let blocked = false;
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const result = await operator.query('select cardinality(pg_blocking_pids($1)) n', [pid]);
        if (result.rows[0].n > 0) {
          blocked = true;
          break;
        }
        await delay(25);
      }
      assert(blocked, 'separate contender session waited on the holder');
      await first.query('commit');
      const reply = await pending;
      if (expectedCode) {
        assert.equal(reply.error?.code, expectedCode);
        await second.query('rollback');
      } else {
        assert.equal(reply.error?.code, undefined);
        await second.query('commit');
      }
      return { winner, loser: reply.data };
    } finally {
      await first.query('rollback');
      await second.query('rollback');
    }
  }

  try {
    await operator.query(
      `insert into auth.users(id,email,email_confirmed_at)
      select actor,'p42-race-'||actor||'@example.test',now() from unnest($1::uuid[]) actor`,
      [actors],
    );
    await operator.query(
      "update public.profiles set role='administrator' where id=any($1::uuid[])",
      [actors],
    );
    fixture = await demo(operator, actors[0]);
    const initial = async (label, place, slugs) =>
      prepare(call, fixture.input(label, place, slugs));
    const publish = (client, c, request) => command(client, rpc.publish, version(c), request);
    const listCase = async (g) =>
      committed(first, actors[0], async () => {
        const { rows } = await first.query(
          'select public.list_championship_reconciliation_cases($1) page',
          [{ groupId: g.groupId, status: 'all' }],
        );
        return rows[0].page.items[0];
      });
    const openAcademicCase = async (scope, next = ['shaw']) => {
      const posted = await call(rpc.publish, version(await initial(scope, 1, ['shaw'])));
      const updated = fixture.input(scope, 1, next, posted.groupId);
      await advanceAcademic(call, posted, updated.outcome);
      return { posted, updated, review: await listCase(posted) };
    };
    const correction = (db, versionNo) =>
      command(db, rpc.correct, {
        matchId: fixture.match,
        expectedMatchVersion: 1,
        expectedResultVersion: versionNo,
        homeScore: 1,
        awayScore: 4,
        reason: 'Synthetic competing reconciliation correction',
      });
    const sportsAt = (revisionNo, college, oldGroup) => {
      const input = fixture.input('sports', 1, [college], oldGroup);
      input.outcome.evidence[0].revisionNo = revisionNo;
      return input;
    };
    let sportsGroup;

    await t.test('two administrators claim the same exclusive position', async () => {
      const a = await initial('exclusive', 1, ['shaw']),
        b = await initial('exclusive', 1, ['muse']);
      await pair(
        (c) => publish(c, a),
        (c) => publish(c, b),
        'PT409',
      );
    });
    await t.test('overlapping ties serialize on occupied positions', async () => {
      const a = await initial('shared', 1, ['shaw', 'muse']),
        b = await initial('shared', 2, ['shaw', 'ling']);
      await pair(
        (c) => publish(c, a),
        (c) => publish(c, b),
        'PT409',
      );
    });
    await t.test('concurrent identical requests return one stored receipt', async () => {
      const c = await initial('retry', 1, ['shaw']),
        request = id();
      const result = await pair(
        (db) => publish(db, c, request),
        (db) => publish(db, c, request),
        null,
        false,
        actors[0],
      );
      assert.deepEqual(result.winner, result.loser);
    });
    await t.test('concurrent request ID reuse with changed input conflicts', async () => {
      const input = fixture.input('retry', 2, ['muse']),
        request = id();
      await pair(
        (db) => command(db, rpc.create, input, request),
        (db) =>
          command(
            db,
            rpc.create,
            { ...input, outcome: { ...input.outcome, rationale: 'Changed synthetic request' } },
            request,
          ),
        'PT409',
        false,
        actors[0],
      );
    });
    await t.test('award waits for result correction then rejects its stale revision', async () => {
      const c = await initial('sports', 1, ['shaw']);
      await pair(
        (db) =>
          command(db, rpc.correct, {
            matchId: fixture.match,
            expectedMatchVersion: 1,
            expectedResultVersion: 2,
            homeScore: 1,
            awayScore: 4,
            reason: 'Synthetic competing correction',
          }),
        (db) => publish(db, c),
        'PT409',
      );
    });
    await t.test('only one concurrent full reversal succeeds', async () => {
      const posted = await call(rpc.publish, version(await initial('reversal', 1, ['shaw'])));
      await pair(
        (db) => command(db, rpc.reverse, reverse(posted)),
        (db) => command(db, rpc.reverse, reverse(posted)),
        'PT409',
      );
    });
    await t.test('competing replacements cannot both release the same award', async () => {
      const posted = await call(rpc.publish, version(await initial('replace', 1, ['shaw'])));
      const a = await prepare(call, fixture.input('replace', 1, ['muse'], posted.groupId));
      const b = await prepare(call, fixture.input('replace', 1, ['ling'], posted.groupId));
      const replace = (db, c) =>
        command(db, rpc.replace, {
          ...version(c),
          expectedGroupVersion: 1,
          reason: 'Synthetic replacement race',
        });
      await pair(
        (db) => replace(db, a),
        (db) => replace(db, b),
        'PT409',
      );
    });
    await t.test('result correction wins the lock before confirmation', async () => {
      sportsGroup = await call(rpc.publish, version(await prepare(call, sportsAt(3, 'shaw'))));
      await committed(first, actors[0], () => correction(first, 3));
      const review = await listCase(sportsGroup);
      await pair(
        (db) => correction(db, 4),
        (db) => command(db, rpc.reconcile, reviewInput(review)),
        'PT409',
      );
    });
    await t.test('second result correction invalidates approved replacement', async () => {
      const caseResult = await listCase(sportsGroup);
      const replacement = await prepare(call, sportsAt(5, 'muse', caseResult.groupId));
      await pair(
        (db) => correction(db, 5),
        (db) =>
          command(db, rpc.reconcile, {
            ...reviewInput(caseResult, 'replace'),
            candidateId: replacement.id,
            expectedCandidateVersion: replacement.version,
          }),
        'PT409',
      );
    });
    await t.test('only one administrator confirms a review token', async () => {
      const { review } = await openAcademicCase('recconf');
      const input = reviewInput(review);
      await pair(
        (db) => command(db, rpc.reconcile, input),
        (db) => command(db, rpc.reconcile, input),
        'PT409',
      );
    });
    await t.test('confirmation loses to a whole-group reversal', async () => {
      const { review } = await openAcademicCase('recreverse');
      await pair(
        (db) => command(db, rpc.reconcile, reviewInput(review, 'reverse')),
        (db) => command(db, rpc.reconcile, reviewInput(review)),
        'PT409',
      );
    });
    await t.test('only one competing reconciliation replacement commits', async () => {
      const { review, updated } = await openAcademicCase('recreplace', ['muse']);
      const a = await prepare(call, updated),
        b = await prepare(call, updated);
      const replace = (db, c) =>
        command(db, rpc.reconcile, {
          ...reviewInput(review, 'replace'),
          candidateId: c.id,
          expectedCandidateVersion: c.version,
        });
      await pair(
        (db) => replace(db, a),
        (db) => replace(db, b),
        'PT409',
      );
    });
    await t.test('concurrent reconciliation retry returns the same receipt', async () => {
      const { review } = await openAcademicCase('recretry');
      const input = reviewInput(review),
        request = id();
      const { winner, loser } = await pair(
        (db) => command(db, rpc.reconcile, input, request),
        (db) => command(db, rpc.reconcile, input, request),
        null,
        false,
        actors[0],
      );
      assert.deepEqual(winner, loser);
    });
    await t.test('changed concurrent reconciliation replay conflicts', async () => {
      const { review } = await openAcademicCase('recmismatch');
      const input = reviewInput(review),
        request = id();
      await pair(
        (db) => command(db, rpc.reconcile, input, request),
        (db) =>
          command(db, rpc.reconcile, { ...input, reason: 'Changed synthetic request' }, request),
        'PT409',
        false,
        actors[0],
      );
    });
    await t.test('demotion prevents a waiting reconciliation from writing', async () => {
      const { review } = await openAcademicCase('recdemote');
      const {
        rows: [profile],
      } = await operator.query('select version from public.profiles where id=$1', [actors[1]]);
      await pair(
        (db) =>
          db.query(
            "select public.update_user_role($1,$2,$3,'student','Synthetic reconciliation demotion')",
            [actors[1], profile.version, id()],
          ),
        (db) => command(db, rpc.reconcile, reviewInput(review)),
        'PT403',
      );
      await operator.query(
        "update public.profiles set role='administrator' where id=$1 and role='student'",
        [actors[1]],
      );
    });
    await t.test('award waits behind administrator demotion and fails role check', async () => {
      const c = await initial('demote', 1, ['shaw']);
      const {
        rows: [profile],
      } = await operator.query('select version from public.profiles where id=$1', [actors[1]]);
      await pair(
        (db) =>
          db.query("select public.update_user_role($1,$2,$3,'student','Synthetic demotion race')", [
            actors[1],
            profile.version,
            id(),
          ]),
        (db) => publish(db, c),
        'PT403',
      );
    });
    await t.test('award waits for rule retirement and rejects retired release', async () => {
      const c = await initial('retire', 1, ['shaw']);
      await pair(
        (db) =>
          db.query("update championship_private.rule_releases set status='retired' where id=$1", [
            fixture.academicRule,
          ]),
        (db) => publish(db, c),
        'PT409',
        true,
        actors[0],
      );
    });
  } finally {
    await archiveDemo(operator, actors[0], fixture);
    await operator.query(
      "update public.profiles set role='student' where id=any($1::uuid[]) and role='administrator'",
      [actors],
    );
    await Promise.all([operator.end(), first.end(), second.end()]);
  }
});
