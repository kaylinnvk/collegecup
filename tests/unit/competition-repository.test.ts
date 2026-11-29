import {
  mockCompetitionCommands as admin,
  mockCompetitionReads as sports,
} from '@/data/adapters/mockCompetitions';
import { switchDemoRole } from '@/data/adapters/mock';
import { parseSportsWrite } from '@/data/contracts/sports';
import { COLLEGES } from '@/constants/product';

function version(row: { id: string; version: number }) {
  return { id: row.id, expectedVersion: row.version, requestId: crypto.randomUUID() };
}

afterEach(async () => {
  await switchDemoRole('student');
});

it('validates strict DTOs and rejects injected demo provenance', () => {
  expect(() =>
    parseSportsWrite('createCompetition', {
      requestId: crypto.randomUUID(),
      seasonId: 'demo-season-2026',
      seriesId: 'demo-sports-festival',
      editionKey: 'intrusion-test',
      title: { en: 'Test', zh: '测试' },
      description: { en: '', zh: '' },
      startsAt: null,
      endsAt: null,
      sportSlots: [],
      isDemo: false,
    }),
  ).toThrow('VALIDATION_ERROR');
});

it('paginates the sports catalog, enforces roles and publishes only deliberate writes', async () => {
  await switchDemoRole('student');
  await expect(sports.listCompetitions({ scope: 'admin' })).rejects.toThrow('FORBIDDEN');
  const first = await sports.listSports({ limit: 1 });
  expect(first.items).toHaveLength(1);
  const next = await sports.listSports({ limit: 1, cursor: first.nextCursor! });
  expect(next.items[0]?.id).not.toEqual(first.items[0]?.id);
  await switchDemoRole('administrator');
  const input = {
    requestId: crypto.randomUUID(),
    seasonId: 'demo-season-2026',
    seriesId: 'demo-sports-festival',
    editionKey: 'repository-test',
    title: { en: 'Test', zh: '测试' },
    description: { en: '', zh: '' },
    startsAt: null,
    endsAt: null,
    sportSlots: [{ sportId: first.items[0]!.id, divisionKey: 'open', divisionName: null }],
  };
  const edition = await admin.createCompetition(input);
  await expect(admin.createCompetition(input)).resolves.toEqual(edition);
  await expect(admin.createCompetition({ ...input, editionKey: 'modified' })).rejects.toThrow(
    'CONFLICT',
  );
  await expect(sports.getCompetition({ id: edition.id })).resolves.toBeNull();
  const fields = {
    competitionId: edition.id,
    competitionSportId: edition.sportSlots[0]!.id,
    fixtureKey: 'round-one',
    homeCollegeId: COLLEGES[0]!.id,
    awayCollegeId: COLLEGES[1]!.id,
    scheduledAt: '2026-12-02T14:00:00+08:00',
    venue: null,
    requestId: crypto.randomUUID(),
  };
  const draft = await admin.createMatch(fields);
  await expect(
    admin.updateCompetition({
      ...version(edition),
      title: edition.title,
      description: edition.description,
      startsAt: null,
      endsAt: null,
      sportSlots: [],
    }),
  ).rejects.toThrow('CONFLICT');
  const published = await admin.publishCompetition(version(edition));
  expect((await sports.getCompetition({ id: edition.id }))?.version).toBeUndefined();
  await expect(sports.getMatch({ id: draft.id })).resolves.toBeNull();
  const fixture = await admin.updateMatch({
    ...version(draft),
    competitionSportId: fields.competitionSportId,
    homeCollegeId: fields.homeCollegeId,
    awayCollegeId: fields.awayCollegeId,
    scheduledAt: fields.scheduledAt,
    venue: null,
    visibility: 'published',
  });
  await expect(
    admin.updateMatchStatus({ ...version(fixture), status: 'cancelled' }),
  ).rejects.toThrow('VALIDATION_ERROR');
  const cancelled = await admin.updateMatchStatus({
    ...version(fixture),
    status: 'cancelled',
    reason: 'Weather',
  });
  await expect(
    admin.updateMatchStatus({ ...version(cancelled), status: 'scheduled' }),
  ).rejects.toThrow('CONFLICT');
  expect((await sports.getMatch({ id: draft.id }))?.status).toBe('cancelled');
  await admin.archiveCompetition({ ...version(published), reason: 'Season closed' });
  await expect(sports.getMatch({ id: draft.id })).resolves.toBeNull();
});
