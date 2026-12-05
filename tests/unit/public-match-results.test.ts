import { repositories } from '@/data/adapters';
import { switchDemoRole } from '@/data/adapters/mock';
import { COLLEGES } from '@/constants/product';
import { publicResultPage } from '@/data/contracts/publicMatchResults';

const seasonId = 'demo-season-2026';
const competitionId = 'demo-competition-sports-festival';
const sportId = 'demo-basketball';
const requestId = () => crypto.randomUUID();

async function createFixture(fixtureKey: string, status: 'live' | 'completed') {
  const fields = {
    competitionSportId: 'demo-open-slot',
    homeCollegeId: COLLEGES[0]!.id,
    awayCollegeId: COLLEGES[1]!.id,
    scheduledAt: '2026-12-02T14:00:00.124321+08:00',
    venue: null,
  };
  const draft = await repositories.admin.createMatch({
    ...fields,
    competitionId,
    fixtureKey,
    requestId: requestId(),
  });
  const published = await repositories.admin.updateMatch({
    ...fields,
    id: draft.id,
    expectedVersion: draft.version,
    visibility: 'published',
    requestId: requestId(),
  });
  return repositories.admin.updateMatchStatus({
    id: published.id,
    expectedVersion: published.version,
    status,
    reason: 'Synthetic result fixture',
    requestId: requestId(),
  });
}

afterEach(async () => switchDemoRole('student'));

it('returns the same final-only DTO as detail, with filtered and nonoverlapping pages', async () => {
  await switchDemoRole('administrator');
  await expect(repositories.results.listPublishedResults({ competitionId })).resolves.toEqual({
    items: [],
    nextCursor: null,
  });
  for (const key of ['result-a', 'result-b', 'result-live']) {
    const fixture = await createFixture(key, key === 'result-live' ? 'live' : 'completed');
    const version = { matchId: fixture.id, expectedMatchVersion: fixture.version };
    const score = await repositories.results.saveMatchScore({
      ...version,
      expectedResultVersion: 0,
      requestId: requestId(),
      kind: key === 'result-live' ? 'provisional' : 'draft',
      homeScore: 4,
      awayScore: 1,
    });
    if (key !== 'result-live') {
      await repositories.results.publishMatchResult({
        ...version,
        expectedResultVersion: score.version,
        revisionNo: score.latest.revisionNo,
        requestId: requestId(),
      });
    }
  }
  const filters = { seasonId, competitionId, sportId, collegeId: COLLEGES[1]!.id, limit: 1 };
  const first = await repositories.results.listPublishedResults(filters);
  expect(first.items).toHaveLength(1);
  expect(first.nextCursor).toEqual({
    scheduledAt: first.items[0]!.scheduledAt,
    matchId: first.items[0]!.result.matchId,
  });
  expect(publicResultPage.parse(first)).toEqual(first);
  await switchDemoRole('student');
  await expect(repositories.results.listPublishedResults(filters)).resolves.toEqual(first);
  const second = await repositories.results.listPublishedResults({
    ...filters,
    cursor: first.nextCursor!,
  });
  expect(second.items).toHaveLength(1);
  expect(second.nextCursor).toBeNull();
  expect(first.items[0]!.result.matchId > second.items[0]!.result.matchId).toBe(true);
  await expect(
    repositories.results.getPublishedResult(first.items[0]!.result.matchId),
  ).resolves.toEqual(first.items[0]!.result);
  for (const filter of [
    { competitionId: 'demo-missing' },
    { seasonId: 'demo-missing' },
    { sportId: 'demo-badminton' },
    { collegeId: COLLEGES[2]!.id },
    { status: 'live' as const },
  ]) {
    await expect(
      repositories.results.listPublishedResults({ ...filters, ...filter }),
    ).resolves.toEqual({ items: [], nextCursor: null });
  }
  await expect(repositories.results.listPublishedResults({ limit: 101 })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
  });
  await switchDemoRole('administrator');
  await repositories.admin.archiveCompetition({
    id: competitionId,
    expectedVersion: 1,
    requestId: requestId(),
    reason: 'Archive simulated test edition',
  });
  await expect(repositories.results.listPublishedResults(filters)).resolves.toEqual({
    items: [],
    nextCursor: null,
  });
});
