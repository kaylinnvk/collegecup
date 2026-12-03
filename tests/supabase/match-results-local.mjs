import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { confirmEmail } from './local-mailpit.mjs';

const endpoint = 'http://127.0.0.1:54321';
const publicKey = process.env.COLLEGE_CUP_LOCAL_PUBLIC_KEY;
const email = process.env.COLLEGE_CUP_LOCAL_ADMIN_EMAIL;
const password = process.env.COLLEGE_CUP_LOCAL_ADMIN_PASSWORD;
const testDivision = process.env.COLLEGE_CUP_LOCAL_RESULTS_TEST_DIVISION;
const approval = 'Synthetic local Phase 3.2 API test';

function isPublicKey(key) {
  if (!key) return false;
  if (key.startsWith('sb_publishable_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon';
  } catch {
    return false;
  }
}

function ok(response) {
  assert.equal(response.error?.code ?? response.error?.name ?? null, null);
  return response.data;
}

function command(client, name, input, requestId = crypto.randomUUID()) {
  return client.rpc(name, { p_input: input, p_request_id: requestId });
}

function read(client, matchId, scope = 'public') {
  return client.rpc('read_match_result', { p_match_id: matchId, p_scope: scope });
}

test(
  'local Data API enforces result lifecycle, suspension and current Auth roles',
  { timeout: 60000 },
  async () => {
    assert(isPublicKey(publicKey), 'Set the local publishable or anon key');
    assert(email && password, 'Set the local test administrator credentials');
    assert(
      testDivision?.startsWith('phase32-api-') &&
        /^[a-z0-9]+(-[a-z0-9]+)*$/.test(testDivision) &&
        testDivision.length <= 60,
      'Supply a new one-use synthetic profile division in COLLEGE_CUP_LOCAL_RESULTS_TEST_DIVISION',
    );
    const options = {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    };
    const admin = createClient(endpoint, publicKey, options);
    const guest = createClient(endpoint, publicKey, options);
    const student = createClient(endpoint, publicKey, options);
    ok(await admin.auth.signInWithPassword({ email, password }));

    const sport = ok(
      await guest
        .from('sports')
        .select('id')
        .eq('slug', 'demo-basketball')
        .eq('is_demo', true)
        .single(),
    );
    const profiles = ok(
      await admin.rpc('list_match_score_profiles', {
        p_sport_id: sport.id,
        p_division_key: testDivision,
      }),
    );
    const profile = profiles.find((row) => row.version === 1 && row.approval_ref === approval);
    assert(
      profiles.length === 1 &&
        profile?.is_demo &&
        profile.allow_final &&
        profile.allow_provisional &&
        !profile.is_active &&
        !profile.suspended_at &&
        profile.activation_state_version === 0,
      'Apply the documented synthetic local score profile',
    );

    let enabledByTest = false;
    let activationStateVersion = profile.activation_state_version;
    let publishedEdition;
    let elevatedProfile;
    const changeRole = (row, role) =>
      admin
        .rpc('update_user_role', {
          p_id: row.id,
          p_role: role,
          p_expected_version: row.version,
          p_request_id: crypto.randomUUID(),
          p_reason: 'Disposable local result authorization test',
        })
        .single();
    try {
      const studentEmail = 'phase32-' + crypto.randomUUID() + '@example.test';
      const account = ok(
        await student.auth.signUp({
          email: studentEmail,
          password: crypto.randomUUID() + 'aA1!',
          options: { emailRedirectTo: 'http://127.0.0.1:5173' },
        }),
      );
      if (!account.session) await confirmEmail(student, studentEmail);
      const studentProfile = ok(
        await student.from('profiles').select('id,role,version').eq('id', account.user.id).single(),
      );
      assert.equal(studentProfile.role, 'student');
      const activated = ok(
        await command(admin, 'set_match_score_profile_active', {
          profileId: profile.id,
          expectedActivationStateVersion: activationStateVersion,
          isActive: true,
        }),
      );
      activationStateVersion = activated.activationStateVersion;
      enabledByTest = true;
      const season = ok(
        await guest
          .from('seasons')
          .select('id,starts_at')
          .eq('is_active', true)
          .eq('is_demo', true)
          .single(),
      );
      const series = ok(
        await admin
          .from('competition_series')
          .select('id')
          .eq('slug', 'demo-sports-festival')
          .single(),
      );
      const colleges = ok(await guest.from('colleges').select('id').eq('is_demo', true).limit(2));
      assert.equal(colleges.length, 2);
      const edition = ok(
        await command(admin, 'create_competition', {
          seasonId: season.id,
          seriesId: series.id,
          editionKey: 'results-' + crypto.randomUUID(),
          title: { en: 'Local results verification', zh: '本地赛果验证' },
          description: { en: '', zh: '' },
          sportSlots: [{ sportId: sport.id, divisionKey: testDivision, divisionName: null }],
        }),
      );
      publishedEdition = ok(
        await command(admin, 'publish_competition', {
          id: edition.id,
          expectedVersion: edition.version,
        }),
      );
      const fixtureFields = {
        competitionSportId: edition.sportSlots[0].id,
        homeCollegeId: colleges[0].id,
        awayCollegeId: colleges[1].id,
        scheduledAt: season.starts_at,
        venue: null,
      };
      let fixture = ok(
        await command(admin, 'create_match', {
          ...fixtureFields,
          competitionId: edition.id,
          fixtureKey: 'results-check',
        }),
      );
      fixture = ok(
        await command(admin, 'update_match', {
          ...fixtureFields,
          id: fixture.id,
          expectedVersion: fixture.version,
          visibility: 'published',
        }),
      );
      fixture = ok(
        await command(admin, 'update_match_status', {
          id: fixture.id,
          expectedVersion: fixture.version,
          status: 'live',
        }),
      );
      const provisional = {
        matchId: fixture.id,
        expectedMatchVersion: fixture.version,
        expectedResultVersion: 0,
        kind: 'provisional',
        homeScore: 4,
        awayScore: 2,
      };
      const dashboard = (client, extra = {}) =>
        client.rpc('read_admin_match_result_dashboard', {
          p_filters: { matchId: fixture.id, ...extra },
        });
      const publishedResults = (client, filters = {}) =>
        client.rpc('list_published_match_results', {
          p_filters: { competitionId: edition.id, ...filters },
        });
      assert((await dashboard(guest)).error);
      assert.equal((await dashboard(student)).error?.code, 'PT403');
      const initialSummary = ok(await dashboard(admin, { search: 'results-check' }));
      assert.equal(initialSummary.counts.awaiting, 1);
      assert.equal(initialSummary.items[0].profileId, profile.id);
      assert.equal(initialSummary.items[0].fixture.id, fixture.id);
      assert((await command(guest, 'save_match_score', provisional)).error);
      assert.equal((await command(student, 'save_match_score', provisional)).error?.code, 'PT403');
      assert.equal((await read(student, fixture.id, 'admin')).error?.code, 'PT403');
      assert.equal(
        (await command(admin, 'save_match_score', { ...provisional, homeScore: 99 })).error?.code,
        'PT422',
      );
      assert.equal(ok(await read(admin, fixture.id, 'admin')), null);
      const first = ok(await command(admin, 'save_match_score', provisional));
      assert.equal(first.visible.kind, 'provisional');
      assert.equal(ok(await read(guest, fixture.id)), null);
      assert.equal(ok(await read(student, fixture.id)), null);
      assert.equal(ok(await read(admin, fixture.id)), null);
      const empty = { items: [], nextCursor: null };
      assert.deepEqual(ok(await publishedResults(guest)), empty);
      assert.deepEqual(ok(await publishedResults(student, { status: 'live' })), empty);
      assert.equal((await publishedResults(guest, { scope: 'admin' })).error?.code, 'PT422');

      fixture = ok(
        await command(admin, 'update_match_status', {
          id: fixture.id,
          expectedVersion: fixture.version,
          status: 'completed',
        }),
      );
      const input = {
        matchId: fixture.id,
        expectedMatchVersion: fixture.version,
        expectedResultVersion: first.version,
        revisionNo: first.latest.revisionNo,
      };
      const receipt = crypto.randomUUID();
      const final = ok(await command(admin, 'publish_match_result', input, receipt));
      assert.deepEqual(ok(await command(admin, 'publish_match_result', input, receipt)), final);
      assert.equal(final.latest.kind, 'published');
      assert.equal(
        (await command(admin, 'publish_match_result', { ...input, revisionNo: 2 }, receipt)).error
          ?.code,
        'PT409',
      );
      const correction = {
        matchId: fixture.id,
        expectedMatchVersion: fixture.version,
        expectedResultVersion: final.version,
        homeScore: 5,
        awayScore: 2,
        reason: 'Synthetic local correction',
      };
      const corrected = ok(await command(admin, 'correct_match_result', correction));
      assert.equal((await command(admin, 'correct_match_result', correction)).error?.code, 'PT409');
      const publicResult = ok(await read(guest, fixture.id));
      assert.deepEqual(Object.keys(publicResult).sort(), [
        'awayScore',
        'homeScore',
        'isDemo',
        'kind',
        'matchId',
        'recordedAt',
        'revisionNo',
      ]);
      assert.equal(publicResult.homeScore, 5);
      assert.equal(publicResult.isDemo, true);
      assert.equal(publicResult.revisionNo, corrected.version);
      assert.deepEqual(ok(await read(student, fixture.id)), publicResult);
      const filters = {
        seasonId: season.id,
        sportId: sport.id,
        collegeId: colleges[1].id,
        status: 'completed',
        limit: 1,
      };
      const list = ok(await publishedResults(guest, filters));
      assert.equal(list.items.length, 1);
      assert.equal(list.nextCursor, null);
      assert.deepEqual(Object.keys(list.items[0]).sort(), [
        'awayCollege',
        'competition',
        'division',
        'homeCollege',
        'result',
        'scheduledAt',
        'sport',
        'venue',
      ]);
      assert.deepEqual(list.items[0].result, publicResult);
      assert.equal(list.items[0].competition.id, edition.id);
      assert.equal(list.items[0].sport.id, sport.id);
      assert.equal(list.items[0].division.key, testDivision);
      assert.deepEqual(ok(await publishedResults(student, filters)), list);
      assert.deepEqual(ok(await publishedResults(admin, filters)), list);
      assert.deepEqual(
        ok(await publishedResults(guest, { collegeId: crypto.randomUUID() })),
        empty,
      );
      assert.equal(
        (await student.rpc('list_match_result_revisions', { p_match_id: fixture.id })).error?.code,
        'PT403',
      );
      assert((await guest.from('match_results').select('*').limit(1)).error);
      assert((await guest.rpc('list_match_result_revisions', { p_match_id: fixture.id })).error);
      assert((await admin.from('match_result_revisions').select('*').limit(1)).error);
      const history = ok(
        await admin.rpc('list_match_result_revisions', { p_match_id: fixture.id }),
      );
      assert.deepEqual(
        history.map(({ kind }) => kind),
        ['published', 'published', 'provisional'],
      );
      assert.equal(history[1].homeScore, 4);
      assert(history.every(({ profileId }) => profileId === profile.id));

      elevatedProfile = ok(await changeRole(studentProfile, 'administrator'));
      const staleSession = ok(await student.auth.getSession()).session.access_token;
      assert.equal(ok(await read(student, fixture.id, 'admin')).version, corrected.version);
      const correctionRequestId = crypto.randomUUID();
      const elevatedCorrection = {
        ...correction,
        expectedResultVersion: corrected.version,
        homeScore: 6,
      };
      const last = ok(
        await command(student, 'correct_match_result', elevatedCorrection, correctionRequestId),
      );
      ok(await changeRole(elevatedProfile, 'student'));
      elevatedProfile = undefined;
      assert(
        ok(await student.auth.getSession()).session.access_token === staleSession,
        'The client still has its original session',
      );
      assert.equal((await read(student, fixture.id, 'admin')).error?.code, 'PT403');
      assert.equal(
        (await command(student, 'correct_match_result', elevatedCorrection, correctionRequestId))
          .error?.code,
        'PT403',
      );
      assert.equal(ok(await read(student, fixture.id)).revisionNo, last.version);

      const suspensionInput = {
        profileId: profile.id,
        expectedActivationStateVersion: activationStateVersion,
        reason: 'Synthetic local release suspension',
      };
      assert.equal(
        (await command(student, 'suspend_match_score_profile', suspensionInput)).error?.code,
        'PT403',
      );
      const suspended = ok(await command(admin, 'suspend_match_score_profile', suspensionInput));
      enabledByTest = false;
      assert.equal(suspended.activationStateVersion, activationStateVersion + 1);
      assert(suspended.suspendedAt);
      assert.equal(
        (
          await command(admin, 'correct_match_result', {
            ...correction,
            expectedResultVersion: last.version,
          })
        ).error?.code,
        'PT409',
      );
      assert.equal(ok(await read(guest, fixture.id)).revisionNo, last.version);
      const afterSuspension = ok(await dashboard(admin, { status: 'published' }));
      assert.equal(afterSuspension.counts.review, 1);
      assert.equal(afterSuspension.items[0].profileStatus, 'suspended');
      assert.deepEqual(afterSuspension.items[0].publishedScore, { homeScore: 6, awayScore: 2 });
      assert.equal(Object.hasOwn(afterSuspension.items[0], 'reason'), false);
      assert.equal(ok(await publishedResults(guest)).items[0].result.revisionNo, last.version);
    } finally {
      try {
        if (publishedEdition) {
          ok(
            await command(admin, 'archive_competition', {
              id: publishedEdition.id,
              expectedVersion: publishedEdition.version,
              reason: 'Archive synthetic results test edition',
            }),
          );
          assert.deepEqual(
            ok(
              await guest.rpc('list_published_match_results', {
                p_filters: { competitionId: publishedEdition.id },
              }),
            ),
            { items: [], nextCursor: null },
          );
        }
      } finally {
        try {
          if (elevatedProfile) ok(await changeRole(elevatedProfile, 'student'));
          if (enabledByTest) {
            ok(
              await command(admin, 'set_match_score_profile_active', {
                profileId: profile.id,
                expectedActivationStateVersion: activationStateVersion,
                isActive: false,
              }),
            );
          }
        } finally {
          await Promise.all([
            student.auth.signOut({ scope: 'local' }),
            admin.auth.signOut({ scope: 'local' }),
          ]);
        }
      }
    }
  },
);
