import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';

const publicKey = process.env.COLLEGE_CUP_LOCAL_PUBLIC_KEY;
const email = process.env.COLLEGE_CUP_LOCAL_ADMIN_EMAIL;
const password = process.env.COLLEGE_CUP_LOCAL_ADMIN_PASSWORD;
const endpoint = 'http://127.0.0.1:54321';

function isPublicKey(key) {
  if (!key) return false;
  if (key.startsWith('sb_publishable_')) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon';
  } catch {
    return false;
  }
}
function ok(result) {
  assert.equal(result.error?.code ?? result.error?.name ?? null, null);
  return result.data;
}
function read(client, kind, filters = {}, scope = 'public') {
  return client.rpc('read_sports_data', { p_kind: kind, p_scope: scope, p_filters: filters });
}
function write(client, operation, input, requestId = crypto.randomUUID()) {
  return client.rpc(operation, { p_input: input, p_request_id: requestId });
}
function version(row) {
  return { id: row.id, expectedVersion: row.version };
}

test(
  'Phase 2 local Data API enforces scope, persists fixtures and rolls back invalid writes',
  { timeout: 60000 },
  async () => {
    assert(isPublicKey(publicKey), 'Set the local publishable or anon key');
    assert(email && password, 'Set the existing local test administrator credentials');
    const options = {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    };
    const guest = createClient(endpoint, publicKey, options);
    const admin = createClient(endpoint, publicKey, options);
    ok(await admin.auth.signInWithPassword({ email, password }));
    const seasons = ok(
      await guest.from('seasons').select('id').eq('is_active', true).eq('is_demo', true),
    );
    const seasonId = seasons[0]?.id;
    assert(seasonId);
    const series = ok(await read(admin, 'series', {}, 'admin')).items.find(
      ({ slug }) => slug === 'demo-sports-festival',
    );
    assert(series, 'Apply the local catalog seed');
    const sports = ok(await read(guest, 'sports')).items;
    const slots = sports
      .slice(0, 2)
      .map((sport) => ({ sportId: sport.id, divisionKey: 'open', divisionName: null }));
    assert.equal(slots.length, 2);
    const colleges = ok(await guest.from('colleges').select('id').eq('is_demo', true).limit(2));
    const form = {
      seasonId,
      seriesId: series.id,
      editionKey: 'api-' + crypto.randomUUID(),
      title: { en: 'Local API competition', zh: '本地测试赛' },
      description: { en: '', zh: '' },
      startsAt: null,
      endsAt: null,
      sportSlots: slots,
    };
    assert((await write(guest, 'create_competition', form)).error);
    const failed = await write(admin, 'create_competition', {
      ...form,
      sportSlots: [slots[0], slots[0]],
    });
    assert.equal(failed.error?.code, 'PT409');
    const retryId = crypto.randomUUID();
    let edition = ok(await write(admin, 'create_competition', form, retryId));
    assert.deepEqual(ok(await write(admin, 'create_competition', form, retryId)), edition);
    assert.equal(edition.isDemo, true);
    assert.deepEqual(ok(await read(guest, 'competitions', { id: edition.id })).items, []);
    assert.equal(
      ok(await read(admin, 'competitions', { id: edition.id }, 'admin')).items[0].id,
      edition.id,
    );
    const fields = {
      competitionSportId: edition.sportSlots[0].id,
      homeCollegeId: colleges[0].id,
      awayCollegeId: colleges[1].id,
      scheduledAt: '2026-12-02T14:00:00+08:00',
      venue: null,
    };
    assert.equal(
      (
        await write(admin, 'create_match', {
          ...fields,
          competitionId: edition.id,
          fixtureKey: 'wrong-slot',
          competitionSportId: crypto.randomUUID(),
        })
      ).error?.code,
      'PT422',
    );
    let fixture = ok(
      await write(admin, 'create_match', {
        ...fields,
        competitionId: edition.id,
        fixtureKey: 'local-one',
      }),
    );
    assert(
      (await admin.from('matches').update({ visibility: 'published' }).eq('id', fixture.id)).error,
    );
    edition = ok(await write(admin, 'publish_competition', version(edition)));
    try {
      assert.deepEqual(ok(await read(guest, 'matches', { id: fixture.id })).items, []);
      fixture = ok(
        await write(admin, 'update_match', {
          ...version(fixture),
          ...fields,
          visibility: 'published',
        }),
      );
      assert.equal(ok(await read(guest, 'matches', { id: fixture.id })).items[0].id, fixture.id);
      assert.equal(
        ok(await read(guest, 'competitions', { id: edition.id })).items[0].version,
        undefined,
      );
      fixture = ok(
        await write(admin, 'update_match_status', {
          ...version(fixture),
          status: 'cancelled',
          reason: 'API test',
        }),
      );
      assert.equal(
        (await write(admin, 'update_match_status', { ...version(fixture), status: 'scheduled' }))
          .error?.code,
        'PT409',
      );
    } finally {
      ok(
        await write(admin, 'archive_competition', {
          ...version(edition),
          reason: 'Archive local API test edition',
        }),
      );
      await admin.auth.signOut({ scope: 'local' });
    }
    assert.deepEqual(ok(await read(guest, 'matches', { id: fixture.id })).items, []);
  },
);
