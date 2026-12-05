import { repositories } from '@/data/adapters';
import { switchDemoRole } from '@/data/adapters/mock';
import { parseResultInput } from '@/data/contracts/matchResults';
import { matchResultWrites } from '@/types/matchResults';

const results = repositories.results;
const matchId = 'demo-match-1';
const request = () => crypto.randomUUID();
const input = {
  matchId,
  expectedMatchVersion: 1,
  expectedResultVersion: 0,
  kind: 'provisional' as const,
  homeScore: 10,
  awayScore: 2,
  requestId: request(),
};

afterEach(async () => {
  await switchDemoRole('student');
});

it('validates integer scores and rejects caller-supplied demo flags and profiles', () => {
  for (const extra of [{ homeScore: 1.5 }, { isDemo: true }, { profileId: request() }]) {
    expect(() =>
      parseResultInput(matchResultWrites.saveMatchScore, { ...input, ...extra }),
    ).toThrow('VALIDATION_ERROR');
  }
  expect(() =>
    parseResultInput(
      matchResultWrites.correctMatchResult,
      {
        matchId,
        requestId: request(),
        expectedMatchVersion: 1,
        expectedResultVersion: 2,
        homeScore: 3,
        awayScore: 1,
        reason: '\t\n',
      },
      'correctMatchResult',
    ),
  ).toThrow(expect.objectContaining({ reason: 'MISSING_CORRECTION_REASON' }));
});

it('enforces the shared fixture lifecycle, revisions, receipts, versions and suspension in mock mode', async () => {
  await switchDemoRole('student');
  await expect(results.getPublishedResult(matchId)).resolves.toBeNull();
  await expect(results.saveMatchScore(input)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await expect(results.listResultHistory({ matchId })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await switchDemoRole('administrator');
  await expect(results.getAdminResult(matchId)).resolves.toBeNull();
  await expect(results.saveMatchScore(input)).rejects.toMatchObject({
    reason: 'INVALID_LIFECYCLE',
  });
  const live = await repositories.admin.updateMatchStatus({
    id: matchId,
    status: 'live',
    expectedVersion: 1,
    requestId: request(),
  });
  const first = { ...input, expectedMatchVersion: live.version };
  const submissions = await Promise.all([
    results.saveMatchScore(first),
    results.saveMatchScore(first),
  ]);
  expect(submissions[0]).toEqual(submissions[1]);
  expect(submissions[0]).toMatchObject({ version: 1, visible: { kind: 'provisional' } });
  await expect(results.saveMatchScore({ ...first, homeScore: 11 })).rejects.toMatchObject({
    reason: 'REQUEST_PAYLOAD_MISMATCH',
  });
  await expect(results.saveMatchScore({ ...first, requestId: request() })).rejects.toMatchObject({
    reason: 'STALE_VERSION',
  });
  await expect(results.getPublishedResult(matchId)).resolves.toBeNull();
  await expect(
    repositories.admin.updateMatch({
      id: matchId,
      expectedVersion: live.version,
      requestId: request(),
      competitionSportId: live.competitionSportId,
      homeCollegeId: live.awayCollege.id,
      awayCollegeId: live.homeCollege.id,
      scheduledAt: live.scheduledAt,
      venue: live.venue,
    }),
  ).rejects.toMatchObject({ code: 'CONFLICT' });
  const draft = await results.saveMatchScore({
    ...first,
    expectedResultVersion: 1,
    kind: 'draft',
    requestId: request(),
    homeScore: 11,
  });
  expect(draft).toMatchObject({ version: 2, visible: { revisionNo: 1, homeScore: 10 } });

  const scope = { sportId: 'demo-basketball', divisionKey: 'open' };
  const [replacement, pinned] = await results.listScoreProfiles(scope);
  const activate = (profileId: string, expectedActivationStateVersion: number) =>
    results.setScoreProfileActive({
      profileId,
      expectedActivationStateVersion,
      isActive: true,
      requestId: request(),
    });
  await expect(activate(replacement!.id, 0)).resolves.toMatchObject({ activationStateVersion: 1 });
  await expect(activate(pinned!.id, 1)).resolves.toMatchObject({ activationStateVersion: 2 });
  await expect(activate(replacement!.id, 0)).rejects.toMatchObject({ reason: 'STALE_VERSION' });
  await activate(replacement!.id, 2);
  const completed = await repositories.admin.updateMatchStatus({
    id: matchId,
    expectedVersion: live.version,
    status: 'completed',
    requestId: request(),
  });
  const published = await results.publishMatchResult({
    matchId,
    expectedMatchVersion: completed.version,
    expectedResultVersion: 2,
    revisionNo: 2,
    requestId: request(),
  });
  expect(published.latest).toMatchObject({
    kind: 'published',
    homeScore: 11,
    profileId: pinned!.id,
    revisionNo: 3,
  });
  const correction = {
    matchId,
    expectedMatchVersion: completed.version,
    expectedResultVersion: 3,
    homeScore: 12,
    awayScore: 2,
    reason: 'Synthetic correction',
    requestId: request(),
  };
  await expect(results.correctMatchResult({ ...correction, homeScore: 50 })).rejects.toMatchObject({
    reason: 'INVALID_SCORE',
  });
  const corrected = await results.correctMatchResult(correction);
  expect(corrected.latest).toMatchObject({ previousRevisionNo: 3, revisionNo: 4 });
  await expect(
    results.listResultHistory({ matchId, beforeRevisionNo: 4, limit: 1 }),
  ).resolves.toMatchObject([{ revisionNo: 3, kind: 'published', homeScore: 11 }]);
  await expect(
    results.suspendScoreProfile({
      profileId: pinned!.id,
      expectedActivationStateVersion: 3,
      reason: 'Simulated suspension',
      requestId: request(),
    }),
  ).resolves.toMatchObject({ activationStateVersion: 4, isActive: false });
  await expect(
    results.correctMatchResult({ ...correction, expectedResultVersion: 4, requestId: request() }),
  ).rejects.toMatchObject({ reason: 'SUSPENDED_PROFILE' });
  await switchDemoRole('student');
  await expect(results.correctMatchResult(correction)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  const publicResult = await results.getPublishedResult(matchId);
  expect(publicResult).toMatchObject({ kind: 'published', revisionNo: 4, homeScore: 12 });
  expect(publicResult).not.toHaveProperty('reason');
  expect(publicResult).not.toHaveProperty('profileId');
  await switchDemoRole('administrator');
  await repositories.admin.archiveCompetition({
    id: completed.competitionId,
    expectedVersion: 1,
    requestId: request(),
    reason: 'Simulation ended',
  });
  await expect(results.getPublishedResult(matchId)).resolves.toBeNull();
  await expect(results.listResultHistory({ matchId })).resolves.toHaveLength(4);
});
