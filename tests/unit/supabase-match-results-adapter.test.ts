import { supabaseMatchResults as results } from '@/data/adapters/supabaseMatchResults';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/data/adapters/supabase', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/data/adapters/supabase')>();
  return { ...original, getSupabaseClient: () => ({ rpc }) };
});
const matchId = '00000000-0000-4000-8000-000000000011';
const profileId = '00000000-0000-4000-8000-000000000022';
const actor = '00000000-0000-4000-8000-000000000033';
const time = '2026-11-29T05:02:03.124321+00:00';
const score = { homeScore: 4, awayScore: 1 };
const publicFinal = {
  matchId,
  ...score,
  kind: 'published',
  revisionNo: 3,
  recordedAt: time,
  isDemo: true,
};
const revision = {
  ...score,
  kind: 'published',
  recordedAt: time,
  revisionNo: 3,
  previousRevisionNo: 2,
  recordedBy: actor,
  profileId,
  profileVersion: 1,
  reason: null,
  publishedAt: time,
};
const adminResult = {
  matchId,
  latest: revision,
  visible: publicFinal,
  version: 3,
  updatedAt: time,
};
const state = {
  profileId,
  profileVersion: 1,
  previousActiveVersion: null,
  isActive: true,
  activationStateVersion: 1,
};
const requestId = '00000000-0000-4000-8000-000000000044';
const mutation = { matchId, expectedMatchVersion: 2, expectedResultVersion: 0, requestId };
const resolve = (data: unknown) => rpc.mockResolvedValueOnce({ data, error: null, status: 200 });
afterEach(() => rpc.mockReset());

it('maps the final-only list and forwards the full keyset cursor and filters in one call', async () => {
  const names = { en: 'Synthetic label', zh: '模拟名称' };
  const row = {
    competition: { id: matchId, title: names },
    sport: { id: profileId, name: names },
    division: { key: 'open', name: null },
    homeCollege: { id: actor, slug: 'shaw', name: names },
    awayCollege: { id: requestId, slug: 'muse', name: names },
    scheduledAt: time,
    venue: null,
    result: publicFinal,
  };
  const filters = {
    seasonId: actor,
    competitionId: matchId,
    sportId: profileId,
    collegeId: requestId,
    status: 'completed' as const,
    limit: 1,
    cursor: { scheduledAt: time, matchId: actor },
  };
  const page = { items: [row], nextCursor: null };
  resolve(page);
  await expect(results.listPublishedResults(filters)).resolves.toEqual(page);
  expect(rpc.mock.calls).toEqual([['list_published_match_results', { p_filters: filters }]]);
  resolve({ items: [{ ...row, result: { ...publicFinal, reason: 'private' } }], nextCursor: null });
  await expect(results.listPublishedResults()).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  resolve({
    items: [{ ...row, result: { ...publicFinal, kind: 'provisional' } }],
    nextCursor: null,
  });
  await expect(results.listPublishedResults()).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  rpc.mockResolvedValueOnce({ data: null, error: { code: 'PT422' }, status: 422 });
  await expect(results.listPublishedResults()).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    databaseCode: 'PT422',
  });
  resolve({ items: [], nextCursor: null });
  await expect(results.listPublishedResults()).resolves.toEqual({ items: [], nextCursor: null });
});

it('loads the administrator dashboard with one scoped summary request', async () => {
  const data = {
    items: [],
    nextCursor: null,
    counts: { eligible: 0, awaiting: 0, provisional: 0, published: 0, review: 0 },
  };
  resolve(data);
  const filters = { matchId, status: 'published' as const, search: 'Shaw', limit: 10 };
  await expect(results.listAdminDashboard(filters)).resolves.toEqual(data);
  expect(rpc.mock.calls).toEqual([['read_admin_match_result_dashboard', { p_filters: filters }]]);
  rpc.mockResolvedValueOnce({ data: null, error: { code: 'PT403' }, status: 403 });
  await expect(results.listAdminDashboard()).rejects.toMatchObject({ code: 'FORBIDDEN' });
});

it('uses explicit visibility scopes and rejects private or provisional public payloads', async () => {
  resolve(publicFinal);
  await expect(results.getPublishedResult(matchId)).resolves.toEqual(publicFinal);
  expect(rpc).toHaveBeenLastCalledWith('read_match_result', {
    p_match_id: matchId,
    p_scope: 'public',
  });
  resolve({ ...publicFinal, recordedBy: actor });
  await expect(results.getPublishedResult(matchId)).rejects.toMatchObject({
    code: 'INTERNAL_ERROR',
  });
  resolve({ ...publicFinal, kind: 'provisional' });
  await expect(results.getPublishedResult(matchId)).rejects.toMatchObject({
    code: 'INTERNAL_ERROR',
  });
  resolve(null);
  await expect(results.getPublishedResult(matchId)).resolves.toBeNull();
  resolve(adminResult);
  await expect(results.getAdminResult(matchId)).resolves.toEqual(adminResult);
  expect(rpc).toHaveBeenLastCalledWith('read_match_result', {
    p_match_id: matchId,
    p_scope: 'admin',
  });
});

it('passes the exclusive history cursor and parses the profile release metadata', async () => {
  resolve([revision]);
  await expect(
    results.listResultHistory({ matchId, beforeRevisionNo: 4, limit: 1 }),
  ).resolves.toEqual([revision]);
  expect(rpc).toHaveBeenLastCalledWith('list_match_result_revisions', {
    p_match_id: matchId,
    p_before_revision_no: 4,
    p_limit: 1,
  });
  resolve([
    {
      id: profileId,
      sport_id: matchId,
      division_key: 'open',
      version: 1,
      score_format: 'integer_pair',
      units: 'Simulated counters',
      min_score: 0,
      max_score: 9,
      allow_ties: false,
      allow_provisional: true,
      allow_final: true,
      approval_ref: null,
      is_active: false,
      is_demo: true,
      created_at: time,
      activation_state_version: 2,
      suspended_at: time,
    },
  ]);
  await expect(
    results.listScoreProfiles({ sportId: matchId, divisionKey: 'open' }),
  ).resolves.toMatchObject([{ id: profileId, activationStateVersion: 2, suspendedAt: time }]);
  expect(rpc).toHaveBeenLastCalledWith('list_match_score_profiles', {
    p_sport_id: matchId,
    p_division_key: 'open',
  });
});

it('uses the exact write RPCs and preserves mutation payloads and receipt data', async () => {
  const save = { ...mutation, ...score, kind: 'provisional' as const };
  const publish = { ...mutation, expectedResultVersion: 2, revisionNo: 2 };
  const correct = {
    ...mutation,
    ...score,
    expectedResultVersion: 3,
    reason: 'Synthetic correction',
  };
  const activate = { requestId, profileId, expectedActivationStateVersion: 0, isActive: true };
  const suspend = {
    requestId,
    profileId,
    expectedActivationStateVersion: 1,
    reason: 'Synthetic suspension',
  };
  const suspended = { ...state, isActive: false, suspendedAt: time, reason: suspend.reason };
  resolve(adminResult);
  await expect(results.saveMatchScore(save)).resolves.toEqual(adminResult);
  resolve(adminResult);
  await expect(results.publishMatchResult(publish)).resolves.toEqual(adminResult);
  resolve(adminResult);
  await expect(results.correctMatchResult(correct)).resolves.toEqual(adminResult);
  resolve(state);
  await expect(results.setScoreProfileActive(activate)).resolves.toEqual(state);
  resolve(suspended);
  await expect(results.suspendScoreProfile(suspend)).resolves.toEqual(suspended);
  const calls = [
    ['save_match_score', save],
    ['publish_match_result', publish],
    ['correct_match_result', correct],
    ['set_match_score_profile_active', activate],
    ['suspend_match_score_profile', suspend],
  ] as const;
  expect(rpc.mock.calls).toEqual(
    calls.map(([name, { requestId, ...payload }]) => [
      name,
      { p_request_id: requestId, p_input: payload },
    ]),
  );
});

it.each([
  ['PT401', 'UNAUTHENTICATED', undefined],
  ['PT403', 'FORBIDDEN', undefined],
  ['PT404', 'NOT_FOUND', 'MATCH_NOT_FOUND'],
  ['PT409', 'CONFLICT', 'RESULT_CONFLICT'],
  ['PT422', 'VALIDATION_ERROR', 'INVALID_RESULT_INPUT'],
  ['23505', 'CONFLICT', 'DUPLICATE_REQUEST'],
])('maps %s and preserves its database code', async (databaseCode, code, reason) => {
  rpc.mockResolvedValueOnce({ data: null, error: { code: databaseCode }, status: 409 });
  await expect(
    results.saveMatchScore({ ...mutation, ...score, kind: 'draft' }),
  ).rejects.toMatchObject({ databaseCode, code, reason });
});

it('preserves retry IDs after ambiguous stale or suspended conflicts and rejects invalid input locally', async () => {
  const input = { ...mutation, ...score, kind: 'draft' as const };
  rpc.mockResolvedValue({ data: null, error: { code: 'PT409' }, status: 409 });
  for (const retry of [input, input]) {
    await expect(results.saveMatchScore(retry)).rejects.toMatchObject({
      code: 'CONFLICT',
      databaseCode: 'PT409',
    });
  }
  expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[0]);
  await expect(
    results.correctMatchResult({ ...mutation, ...score, reason: '\n' }),
  ).rejects.toMatchObject({ reason: 'MISSING_CORRECTION_REASON' });
  expect(rpc).toHaveBeenCalledTimes(2);
});

it('requires sign-in when the API denies an anonymous execute grant', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { code: '42501' }, status: 401 });
  await expect(
    results.saveMatchScore({ ...mutation, ...score, kind: 'draft' }),
  ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', databaseCode: '42501' });
});
