import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';

const require = createRequire(
  new URL('../../node_modules/.phase31-tools/package.json', import.meta.url),
);
const { Client } = require('pg');
const password = process.env.COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD;
const port = Number(process.env.COLLEGE_CUP_LOCAL_DB_TEST_PORT ?? 54322);
const commands = new Set([
  'save_match_score',
  'publish_match_result',
  'correct_match_result',
  'set_match_score_profile_active',
  'suspend_match_score_profile',
  'archive_competition',
]);

function connection() {
  assert(Number.isInteger(port) && port > 0 && port < 65536);
  return new Client({
    host: '127.0.0.1',
    port,
    database: 'postgres',
    user: 'postgres',
    password,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
  });
}

async function beginActor(client, id) {
  await client.query('begin');
  await client.query('set local role authenticated');
  await client.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
}

async function command(client, name, input, requestId = crypto.randomUUID()) {
  assert(commands.has(name));
  const result = await client.query(`select public.${name}($1,$2) as receipt`, [requestId, input]);
  return result.rows[0].receipt;
}

function score(matchId, overrides = {}) {
  return {
    matchId,
    expectedMatchVersion: 1,
    expectedResultVersion: 0,
    kind: 'draft',
    homeScore: 3,
    awayScore: 1,
    ...overrides,
  };
}

function publish(matchId) {
  return { matchId, expectedMatchVersion: 1, expectedResultVersion: 1, revisionNo: 1 };
}

test('Phase 3.1.1 overlapping local PostgreSQL transactions', { timeout: 120000 }, async (t) => {
  assert(
    password,
    'Set the verified local database password in COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD',
  );
  const observer = connection();
  const sessionA = connection();
  const sessionB = connection();
  const actors = [crypto.randomUUID(), crypto.randomUUID()];
  const editions = [];
  const profiles = [];
  const tag = crypto.randomUUID();
  let catalog;
  let installed = false;

  async function operatorCommand(name, input) {
    await beginActor(sessionA, actors[0]);
    try {
      const result = await command(sessionA, name, input);
      await sessionA.query('commit');
      return result;
    } catch (error) {
      await sessionA.query('rollback');
      throw error;
    }
  }

  async function profilePair(suffix, includeReplacement = false) {
    const division = `race-${suffix}-${tag}`;
    const rows = await observer.query(
      `insert into public.match_score_profiles(sport_id,division_key,version,score_format,units,
        min_score,max_score,allow_ties,allow_provisional,allow_final,approval_ref,is_active)
      select $1,$2,n,'integer_pair','Synthetic units',0,9,true,true,true,'Local concurrency fixture',n=1
      from generate_series(1,$3::int) n returning id,version`,
      [catalog.sport, division, includeReplacement ? 2 : 1],
    );
    profiles.push(division);
    return {
      division,
      initial: rows.rows.find((row) => row.version === 1).id,
      replacement: rows.rows.find((row) => row.version === 2)?.id,
    };
  }

  async function fixture(division) {
    const edition = crypto.randomUUID();
    const slot = crypto.randomUUID();
    const match = crypto.randomUUID();
    const key = 'race-' + edition;
    await observer.query('begin');
    try {
      await observer.query(
        `insert into public.competitions(id,season_id,series_id,edition_key,title_en,title_zh,
          status,published_at,is_demo) values($1,$2,$3,$4,'Synthetic race fixture','模拟并发测试','published',now(),true)`,
        [edition, catalog.season, catalog.series, key],
      );
      await observer.query(
        `insert into public.competition_sports(id,competition_id,sport_id,division_key) values($1,$2,$3,$4)`,
        [slot, edition, catalog.sport, division],
      );
      await observer.query(
        `insert into public.matches(id,competition_id,competition_sport_id,fixture_key,home_college_id,
          away_college_id,scheduled_at,status,visibility,published_at,is_demo)
        values($1,$2,$3,$4,$5,$6,$7,'completed','published',now(),true)`,
        [match, edition, slot, key, catalog.home, catalog.away, catalog.starts],
      );
      await observer.query('commit');
    } catch (error) {
      await observer.query('rollback');
      throw error;
    }
    editions.push(edition);
    return { edition, match, slot };
  }

  async function overlap(left, right, sameActor = false) {
    let pending;
    await beginActor(sessionA, actors[0]);
    try {
      const first = await command(sessionA, ...left);
      await beginActor(sessionB, sameActor ? actors[0] : actors[1]);
      pending = command(sessionB, ...right).then(
        (reply) => ({ reply }),
        (error) => ({ error }),
      );
      const deadline = Date.now() + 5000;
      let blocked = false;
      while (!blocked && Date.now() < deadline) {
        const result = await observer.query(
          'select $2::int = any(pg_blocking_pids($1::int)) as blocked',
          [sessionB.processID, sessionA.processID],
        );
        blocked = result.rows[0].blocked;
        if (!blocked) await delay(20);
      }
      assert(blocked, 'Session B must be observed waiting on session A before session A commits');
      await sessionA.query('commit');
      const second = await pending;
      await sessionB.query(second.error ? 'rollback' : 'commit');
      return { first, ...second };
    } finally {
      await sessionA.query('rollback');
      await pending;
      await sessionB.query('rollback');
    }
  }

  async function revisions(match) {
    const r = await observer.query(
      'select revision_no,kind,home_score,profile_id from public.match_result_revisions where match_id=$1 order by revision_no',
      [match],
    );
    return r.rows;
  }

  async function receipts(requestId) {
    const r = await observer.query(
      'select count(*)::int as n from public.admin_audit_log where request_id=$1',
      [requestId],
    );
    return r.rows[0].n;
  }

  try {
    await Promise.all([observer.connect(), sessionA.connect(), sessionB.connect()]);
    const target = await observer.query(
      "select 1 from supabase_migrations.schema_migrations where version='202611290004'",
    );
    assert.equal(target.rowCount, 1);
    const references = await observer.query(`
      select season.id as season, season.starts_at as starts, series.id as series,
        sport.id as sport, home.id as home, away.id as away
      from public.seasons season cross join public.competition_series series cross join public.sports sport
      cross join public.colleges home cross join public.colleges away
      where season.is_active and season.is_demo and series.is_demo and series.slug='demo-sports-festival'
        and sport.is_demo and sport.slug='demo-basketball' and home.is_demo and home.slug='shaw'
        and away.is_demo and away.slug='muse'`);
    assert.equal(references.rowCount, 1, 'Phase 2 synthetic catalog must be present');
    catalog = references.rows[0];
    await observer.query('begin');
    try {
      await observer.query(
        `insert into auth.users(id,email,email_confirmed_at)
          select id,'phase311-race-' || id || '@example.test',now() from unnest($1::uuid[]) v(id)`,
        [actors],
      );
      await observer.query(
        "update public.profiles set role='administrator' where id=any($1::uuid[])",
        [actors],
      );
      await observer.query('commit');
      installed = true;
    } catch (error) {
      await observer.query('rollback');
      throw error;
    }
    const base = await profilePair('common');

    await t.test('two simultaneous first submissions create one head and revision', async () => {
      const { match } = await fixture(base.division);
      const result = await overlap(
        ['save_match_score', score(match)],
        ['save_match_score', score(match, { homeScore: 4 })],
      );
      assert.equal(result.first.version, 1);
      assert.equal(result.error?.code, 'PT409');
      assert.deepEqual(
        (await revisions(match)).map((r) => r.home_score),
        [3],
      );
    });

    await t.test('two administrators correcting one final preserve the original', async () => {
      const { match } = await fixture(base.division);
      await operatorCommand('save_match_score', score(match));
      await operatorCommand('publish_match_result', publish(match));
      const input = {
        matchId: match,
        expectedMatchVersion: 1,
        expectedResultVersion: 2,
        homeScore: 4,
        awayScore: 1,
        reason: 'Local concurrent correction',
      };
      const result = await overlap(
        ['correct_match_result', input],
        ['correct_match_result', { ...input, homeScore: 5 }],
      );
      assert.equal(result.first.version, 3);
      assert.equal(result.error?.code, 'PT409');
      assert.deepEqual(
        (await revisions(match)).map((r) => [r.kind, r.home_score]),
        [
          ['draft', 3],
          ['published', 3],
          ['published', 4],
        ],
      );
    });

    await t.test('simultaneous identical retries share one audit receipt', async () => {
      const { match } = await fixture(base.division);
      const request = crypto.randomUUID();
      const args = ['save_match_score', score(match), request];
      const result = await overlap(args, args, true);
      assert.deepEqual(result.reply, result.first);
      assert.equal((await revisions(match)).length, 1);
      assert.equal(await receipts(request), 1);
    });

    await t.test('simultaneous changed payloads with the same request ID conflict', async () => {
      const { match } = await fixture(base.division);
      const request = crypto.randomUUID();
      const result = await overlap(
        ['save_match_score', score(match), request],
        ['save_match_score', score(match, { homeScore: 4 }), request],
        true,
      );
      assert.equal(result.error?.code, 'PT409');
      assert.deepEqual(
        (await revisions(match)).map((r) => r.home_score),
        [3],
      );
      assert.equal(await receipts(request), 1);
    });

    await t.test(
      'first slot pin waits for concurrent activation and selects the committed release',
      async () => {
        const pair = await profilePair('switch', true);
        const { match, slot } = await fixture(pair.division);
        const result = await overlap(
          [
            'set_match_score_profile_active',
            {
              profileId: pair.replacement,
              expectedActivationStateVersion: 0,
              isActive: true,
            },
          ],
          ['save_match_score', score(match)],
        );
        assert.equal(result.first.activationStateVersion, 1);
        assert.equal(result.reply?.latest.profileId, pair.replacement);
        const pin = await observer.query(
          'select profile_id from public.competition_score_profile_pins where competition_sport_id=$1',
          [slot],
        );
        assert.equal(pin.rows[0].profile_id, pair.replacement);
      },
    );

    await t.test('edition archive blocks the racing final publication', async () => {
      const { edition, match } = await fixture(base.division);
      await operatorCommand('save_match_score', score(match));
      const request = crypto.randomUUID();
      const result = await overlap(
        [
          'archive_competition',
          { id: edition, expectedVersion: 1, reason: 'Local concurrency fixture' },
        ],
        ['publish_match_result', publish(match), request],
      );
      assert.equal(result.first.status, 'archived');
      assert.equal(result.error?.code, 'PT409');
      assert.deepEqual(
        (await revisions(match)).map((r) => r.kind),
        ['draft'],
      );
      assert.equal(await receipts(request), 0);
    });

    await t.test(
      'final publication rechecks a pinned release after concurrent suspension',
      async () => {
        const pair = await profilePair('suspend');
        const { match } = await fixture(pair.division);
        await operatorCommand('save_match_score', score(match));
        const request = crypto.randomUUID();
        const result = await overlap(
          [
            'suspend_match_score_profile',
            {
              profileId: pair.initial,
              expectedActivationStateVersion: 0,
              reason: 'Local concurrency fixture',
            },
          ],
          ['publish_match_result', publish(match), request],
        );
        assert.equal(result.first.activationStateVersion, 1);
        assert.equal(result.error?.code, 'PT409');
        assert.deepEqual(
          (await revisions(match)).map((row) => row.kind),
          ['draft'],
        );
        assert.equal(await receipts(request), 0);
      },
    );
  } finally {
    try {
      if (installed) {
        for (const edition of editions) {
          const {
            rows: [row],
          } = await observer.query(
            "select version from public.competitions where id=$1 and status='published'",
            [edition],
          );
          if (row)
            await operatorCommand('archive_competition', {
              id: edition,
              expectedVersion: row.version,
              reason: 'Archive local concurrency fixture',
            });
        }
        for (const division of profiles) {
          const {
            rows: [row],
          } = await observer.query(
            `
            select p.id, coalesce(s.version,0) as state from public.match_score_profiles p
            left join private.match_score_activation_states s using (sport_id,division_key)
            where p.sport_id=$1 and p.division_key=$2 and p.is_active`,
            [catalog.sport, division],
          );
          if (row)
            await operatorCommand('set_match_score_profile_active', {
              profileId: row.id,
              expectedActivationStateVersion: row.state,
              isActive: false,
            });
        }
      }
    } finally {
      try {
        if (installed)
          await observer.query(
            "update public.profiles set role='student', version=version+1 where id=any($1::uuid[])",
            [actors],
          );
      } finally {
        await Promise.allSettled([observer.end(), sessionA.end(), sessionB.end()]);
      }
    }
  }
});
