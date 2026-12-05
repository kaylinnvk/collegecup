import { COLLEGES } from '@/constants/product';
import { RepositoryError } from '@/data/contracts';
import {
  allowedFixtureTransitions,
  parseSportsWrite,
  sportsFilters,
  validateSports,
  type sportsWrites,
  type CatalogAdmin,
  type CatalogFilter,
  type CatalogSport,
  type CompetitionCommands,
  type CompetitionEdition,
  type CompetitionReads,
  type CompetitionSeason,
  type CompetitionSeries,
  type Fixture,
  type SportSlotInput,
  type SportsWrite,
} from '@/data/contracts/sports';
import { mockAuth } from './mock';

const initialTime = '2026-11-29T00:00:00Z';
const season: CompetitionSeason = {
  id: 'demo-season-2026',
  name: 'Demo 2026',
  startsAt: '2026-09-01T00:00:00+08:00',
  endsAt: '2027-06-30T23:59:59+08:00',
  isActive: true,
  isDemo: true,
};
const demoStamp = { isDemo: true, version: 1, createdAt: initialTime, updatedAt: initialTime };
const schools = COLLEGES.map(({ id, slug, nameEn, nameZh, isDemo }) => ({
  id,
  slug,
  name: { en: nameEn, zh: nameZh },
  isDemo,
}));
const sports = new Map<string, CatalogAdmin<CatalogSport>>();
const series = new Map<string, CatalogAdmin<CompetitionSeries>>();
const editions = new Map<string, CatalogAdmin<CompetitionEdition>>();
const fixtures = new Map<string, CatalogAdmin<Fixture>>();
const scoredFixtures = new Set<string>();
const receipts = new Map<string, { input: string; result: unknown }>();
for (const [slug, en, zh, displayOrder] of [
  ['demo-basketball', 'Basketball', '篮球', 10],
  ['demo-badminton', 'Badminton', '羽毛球', 20],
  ['demo-volleyball', 'Volleyball', '排球', 30],
] as const) {
  sports.set(slug, {
    ...demoStamp,
    id: slug,
    slug,
    name: { en, zh },
    description: { en: '', zh: '' },
    isActive: true,
    displayOrder,
  });
}
const seriesId = 'demo-sports-festival';
series.set(seriesId, {
  ...demoStamp,
  id: seriesId,
  slug: seriesId,
  title: { en: 'Demo Sports Festival', zh: '模拟体育节' },
});
const competitionId = 'demo-competition-sports-festival';
const sport = sports.get('demo-basketball')!;
editions.set(competitionId, {
  ...demoStamp,
  id: competitionId,
  seasonId: season.id,
  seriesId,
  editionKey: 'demo-2026',
  title: { en: 'Demo Sports Festival', zh: '模拟体育节' },
  description: { en: 'Simulated catalog for local development.', zh: '本地开发模拟赛事目录。' },
  sportSlots: [{ id: 'demo-open-slot', sport, divisionKey: 'open', divisionName: null }],
  startsAt: '2026-12-01T09:00:00+08:00',
  endsAt: '2026-12-07T18:00:00+08:00',
  publishedAt: initialTime,
  status: 'published',
});
fixtures.set('demo-match-1', {
  ...demoStamp,
  id: 'demo-match-1',
  competitionId,
  competitionSportId: 'demo-open-slot',
  fixtureKey: 'demo-fixture',
  homeCollege: schools[0]!,
  awayCollege: schools[1]!,
  status: 'scheduled',
  visibility: 'published',
  scheduledAt: '2026-12-01T14:00:00+08:00',
  venue: { en: 'Demo Sports Hall', zh: '模拟体育馆' },
  publishedAt: initialTime,
});

// 2026 college basketball league, from the published order of play (秩序册, 2026-10-19).
// Knockout fixtures (19–26) are added once the group stage decides the teams.
const leagueStamp = { ...demoStamp, isDemo: false };
const leagueSeriesId = 'college-basketball-league';
series.set(leagueSeriesId, {
  ...leagueStamp,
  id: leagueSeriesId,
  slug: leagueSeriesId,
  title: { en: 'College Basketball League', zh: '书院篮球联赛' },
});
const leagueId = 'college-basketball-league-2026';
const leagueSlots = {
  men: {
    id: 'basketball-league-2026-men',
    sport,
    divisionKey: 'men',
    divisionName: { en: "Men's", zh: '男子' },
  },
  women: {
    id: 'basketball-league-2026-women',
    sport,
    divisionKey: 'women',
    divisionName: { en: "Women's", zh: '女子' },
  },
};
editions.set(leagueId, {
  ...leagueStamp,
  id: leagueId,
  seasonId: season.id,
  seriesId: leagueSeriesId,
  editionKey: '2026',
  title: {
    en: '2026 CUHK-Shenzhen College Basketball League',
    zh: '2026年香港中文大学（深圳）书院篮球联赛',
  },
  description: {
    en: "Men's and women's 5-on-5. Group stage, then semi-finals, third-place games and finals on November 13.",
    zh: '男子、女子5人制篮球赛。小组赛后进行半决赛、季军赛，11月13日决赛。',
  },
  sportSlots: [leagueSlots.men, leagueSlots.women],
  startsAt: '2026-10-21T18:30:00+08:00',
  endsAt: '2026-11-13T22:00:00+08:00',
  publishedAt: initialTime,
  status: 'published',
});
const leagueVenue = { en: 'University Gymnasium, Basketball Court 02', zh: '大学体育馆篮球场02' };
const school = (slug: string) => schools.find((college) => college.slug === slug)!;
for (const [number, division, date, time, home, away] of [
  [1, 'men', '2026-10-21', '18:30', 'diligentia', 'duan-family'],
  [2, 'men', '2026-10-21', '20:00', 'eighth', 'shaw'],
  [3, 'women', '2026-10-23', '18:30', 'harmonia', 'muse'],
  [4, 'women', '2026-10-23', '20:00', 'shaw', 'minerva'],
  [5, 'men', '2026-10-25', '18:30', 'ling', 'muse'],
  [6, 'men', '2026-10-25', '20:00', 'harmonia', 'minerva'],
  [7, 'men', '2026-10-27', '18:30', 'muse', 'diligentia'],
  [8, 'men', '2026-10-27', '20:00', 'eighth', 'harmonia'],
  [9, 'women', '2026-10-28', '18:30', 'ling', 'shaw'],
  [10, 'men', '2026-10-28', '20:00', 'minerva', 'shaw'],
  [11, 'women', '2026-10-30', '18:30', 'muse', 'diligentia'],
  [12, 'men', '2026-10-30', '20:00', 'diligentia', 'ling'],
  [13, 'men', '2026-11-03', '18:30', 'duan-family', 'muse'],
  [14, 'women', '2026-11-03', '20:00', 'diligentia', 'harmonia'],
  [15, 'women', '2026-11-04', '18:30', 'minerva', 'ling'],
  [16, 'men', '2026-11-04', '20:00', 'minerva', 'eighth'],
  [17, 'men', '2026-11-06', '18:30', 'shaw', 'harmonia'],
  [18, 'men', '2026-11-06', '20:00', 'ling', 'duan-family'],
] as const) {
  const fixtureKey = `match-${String(number).padStart(2, '0')}`;
  const id = `${leagueId}-${fixtureKey}`;
  fixtures.set(id, {
    ...leagueStamp,
    id,
    competitionId: leagueId,
    competitionSportId: leagueSlots[division].id,
    fixtureKey,
    homeCollege: school(home),
    awayCollege: school(away),
    status: 'scheduled',
    visibility: 'published',
    scheduledAt: `${date}T${time}:00+08:00`,
    venue: leagueVenue,
    publishedAt: initialTime,
  });
}

function requireCondition(
  condition: unknown,
  code: RepositoryError['code'] = 'VALIDATION_ERROR',
): asserts condition {
  if (!condition) throw new RepositoryError(code);
}
async function admin() {
  const user = await mockAuth.getCurrentUser();
  requireCondition(user, 'UNAUTHENTICATED');
  requireCondition(user.role === 'administrator', 'FORBIDDEN');
  return user;
}
function existing<T>(value: T | undefined) {
  requireCondition(value !== undefined, 'NOT_FOUND');
  return value;
}
function edit<T extends { version: number }>(
  values: Map<string, T>,
  input: { id: string; expectedVersion: number },
) {
  const record = existing(values.get(input.id));
  requireCondition(record.version === input.expectedVersion, 'CONFLICT');
  return record;
}
function page<T>(rows: T[], { cursor, limit = 25 }: CatalogFilter) {
  const offset = Number(cursor ?? 0);
  return {
    items: rows.slice(offset, offset + limit),
    nextCursor: rows.length > offset + limit ? String(offset + limit) : null,
  };
}
function project<T extends { version: number }>(row: T, scope?: 'public' | 'admin') {
  const { version, ...safe } = row;
  return { ...safe, ...(scope === 'admin' && { version }) };
}
function editionProjection(row: CatalogAdmin<CompetitionEdition>) {
  return {
    ...row,
    sportSlots: row.sportSlots.map((slot) => ({
      ...slot,
      sport: project(existing(sports.get(slot.sport.id))),
    })),
  };
}
function chronological(a: string | null, b: string | null, aId: string, bId: string) {
  if (a === null && b !== null) return 1;
  if (b === null && a !== null) return -1;
  return (a && b ? Date.parse(a) - Date.parse(b) : 0) || aId.localeCompare(bId);
}
function fixturePublic(row: Fixture) {
  return row.visibility === 'published' && editions.get(row.competitionId)?.status === 'published';
}

export function getMockResultFixture(id: string) {
  const fixture = fixtures.get(id);
  const edition = fixture && editions.get(fixture.competitionId);
  const slot = edition?.sportSlots.find((entry) => entry.id === fixture?.competitionSportId);
  return fixture && edition && slot ? { fixture, edition, slot } : null;
}

export function listMockResultFixtures() {
  return [...fixtures.keys()].flatMap((id) => getMockResultFixture(id) ?? []);
}

export function markMockMatchScored(id: string) {
  scoredFixtures.add(id);
}

export const mockCompetitionReads: CompetitionReads = {
  listSeasons: () => Promise.resolve([season]),
  async listSports(input = {}) {
    const filter = validateSports(sportsFilters.sports, input);
    if (filter.scope === 'admin') await admin();
    return page(
      [...sports.values()]
        .filter((row) => filter.scope === 'admin' || row.isActive)
        .sort((a, b) => a.displayOrder - b.displayOrder || a.slug.localeCompare(b.slug))
        .map((row) => project(row, filter.scope)),
      filter,
    );
  },
  async getSport(input) {
    const filter = validateSports(sportsFilters.detail, input);
    if (filter.scope === 'admin') await admin();
    const row = sports.get(filter.id);
    return row && (filter.scope === 'admin' || row.isActive) ? project(row, filter.scope) : null;
  },
  async listCompetitionSeries(input = {}) {
    const filter = validateSports(sportsFilters.series, input);
    if (filter.scope === 'admin') await admin();
    return page(
      [...series.values()]
        .filter(
          (row) =>
            filter.scope === 'admin' ||
            [...editions.values()].some(
              (edition) => edition.seriesId === row.id && edition.status === 'published',
            ),
        )
        .sort((a, b) => a.slug.localeCompare(b.slug))
        .map((row) => project(row, filter.scope)),
      filter,
    );
  },
  async listCompetitions(input = {}) {
    const filter = validateSports(sportsFilters.competitions, input);
    if (filter.scope === 'admin') await admin();
    return page(
      [...editions.values()]
        .filter(
          (row) =>
            (filter.scope === 'admin' || row.status === 'published') &&
            (!filter.seasonId || row.seasonId === filter.seasonId) &&
            (!filter.status || row.status === filter.status) &&
            (!filter.sportId || row.sportSlots.some(({ sport }) => sport.id === filter.sportId)),
        )
        .sort((a, b) => chronological(a.startsAt, b.startsAt, a.id, b.id))
        .map((row) => project(editionProjection(row), filter.scope)),
      filter,
    );
  },
  async getCompetition(input) {
    const filter = validateSports(sportsFilters.detail, input);
    if (filter.scope === 'admin') await admin();
    const row = editions.get(filter.id);
    return row && (filter.scope === 'admin' || row.status === 'published')
      ? project(editionProjection(row), filter.scope)
      : null;
  },
  async listMatches(input = {}) {
    const filter = validateSports(sportsFilters.matches, input);
    if (filter.scope === 'admin') await admin();
    return page(
      [...fixtures.values()]
        .filter(
          (row) =>
            (filter.scope === 'admin' || fixturePublic(row)) &&
            (!filter.competitionId || row.competitionId === filter.competitionId) &&
            (!filter.seasonId || editions.get(row.competitionId)?.seasonId === filter.seasonId) &&
            (!filter.status || row.status === filter.status) &&
            (!filter.collegeId ||
              row.homeCollege.id === filter.collegeId ||
              row.awayCollege.id === filter.collegeId) &&
            (!filter.from ||
              (row.scheduledAt && Date.parse(row.scheduledAt) >= Date.parse(filter.from))) &&
            (!filter.to ||
              (row.scheduledAt && Date.parse(row.scheduledAt) <= Date.parse(filter.to))),
        )
        .sort((a, b) => chronological(a.scheduledAt, b.scheduledAt, a.id, b.id))
        .map((row) => project(row, filter.scope)),
      filter,
    );
  },
  async getMatch(input) {
    const filter = validateSports(sportsFilters.detail, input);
    if (filter.scope === 'admin') await admin();
    const row = fixtures.get(filter.id);
    return row && (filter.scope === 'admin' || fixturePublic(row))
      ? project(row, filter.scope)
      : null;
  },
};

function now() {
  return new Date().toISOString();
}
function stamp() {
  const time = now();
  return { ...demoStamp, createdAt: time, updatedAt: time };
}
function save<T extends { id: string; version: number; updatedAt: string }>(
  values: Map<string, T>,
  row: T,
  changes: Partial<T>,
) {
  const next = { ...row, ...changes, version: row.version + 1, updatedAt: now() };
  values.set(row.id, next);
  return next;
}
function insert<T extends { id: string }>(values: Map<string, T>, row: T) {
  values.set(row.id, row);
  return row;
}
async function mutate<K extends keyof typeof sportsWrites, T>(
  action: K,
  input: SportsWrite<K>,
  run: (payload: SportsWrite<K>) => T,
) {
  const user = await admin();
  const payload = parseSportsWrite(action, input);
  const key = user.id + ':' + action + ':' + payload.requestId;
  const fingerprint = JSON.stringify(payload);
  const saved = receipts.get(key);
  if (saved) {
    requireCondition(saved.input === fingerprint, 'CONFLICT');
    return structuredClone(saved.result as T);
  }
  const result = run(payload);
  receipts.set(key, { input: fingerprint, result: structuredClone(result) });
  return result;
}
function dateWithin(value: string | null, startsAt: string | null, endsAt: string | null) {
  return (
    !value ||
    ((!startsAt || Date.parse(value) >= Date.parse(startsAt)) &&
      (!endsAt || Date.parse(value) <= Date.parse(endsAt)))
  );
}
function editionSlots(edition: CompetitionEdition, slots: SportSlotInput[]) {
  const references = new Set(
    [...fixtures.values()]
      .filter((row) => row.competitionId === edition.id)
      .map((row) => row.competitionSportId),
  );
  const next = slots.map((entry) => {
    const sport = existing(sports.get(entry.sportId));
    requireCondition(sport.isDemo === edition.isDemo);
    const old = entry.id ? edition.sportSlots.find(({ id }) => id === entry.id) : undefined;
    requireCondition(!entry.id || old);
    if (!old || old.sport.id !== sport.id || old.divisionKey !== entry.divisionKey) {
      requireCondition(sport.isActive);
      requireCondition(edition.status === 'draft' && (!old || !references.has(old.id)), 'CONFLICT');
    }
    return {
      id: entry.id ?? crypto.randomUUID(),
      sport: project(sport),
      divisionKey: entry.divisionKey,
      divisionName: entry.divisionName,
    };
  });
  for (const slot of edition.sportSlots) {
    if (edition.status !== 'draft' || references.has(slot.id)) {
      requireCondition(
        next.some(({ id }) => id === slot.id),
        'CONFLICT',
      );
    }
  }
  return next;
}
function validateFixture(
  edition: CompetitionEdition,
  input: SportsWrite<'createMatch'> | SportsWrite<'updateMatch'>,
) {
  requireCondition(edition.status !== 'archived', 'CONFLICT');
  requireCondition(edition.sportSlots.some((slot) => slot.id === input.competitionSportId));
  const homeCollege = schools.find(({ id }) => id === input.homeCollegeId);
  const awayCollege = schools.find(({ id }) => id === input.awayCollegeId);
  requireCondition(
    homeCollege?.isDemo === edition.isDemo && awayCollege?.isDemo === edition.isDemo,
  );
  requireCondition(
    dateWithin(input.scheduledAt, season.startsAt, season.endsAt) &&
      dateWithin(input.scheduledAt, edition.startsAt, edition.endsAt),
  );
  return {
    homeCollege,
    awayCollege,
    competitionSportId: input.competitionSportId,
    scheduledAt: input.scheduledAt,
    venue: input.venue,
  };
}
function editableFixture(input: { id: string; expectedVersion: number }) {
  const row = edit(fixtures, input);
  const edition = existing(editions.get(row.competitionId));
  requireCondition(row.visibility !== 'archived' && edition.status !== 'archived', 'CONFLICT');
  return { row, edition };
}
const sameTime = (left: string | null, right: string | null) =>
  left === right || (left !== null && right !== null && Date.parse(left) === Date.parse(right));

export const mockCompetitionCommands: CompetitionCommands = {
  createSport: (input) =>
    mutate(
      'createSport',
      input,
      ({ seasonId, slug, name, description, displayOrder, isActive }) => {
        requireCondition(seasonId === season.id, 'NOT_FOUND');
        requireCondition(![...sports.values()].some((row) => row.slug === slug), 'CONFLICT');
        return insert(sports, {
          ...stamp(),
          id: crypto.randomUUID(),
          slug,
          name,
          description,
          displayOrder,
          isActive,
        });
      },
    ),
  updateSport: (input) =>
    mutate(
      'updateSport',
      input,
      ({ id, expectedVersion, name, description, displayOrder, isActive }) =>
        save(sports, edit(sports, { id, expectedVersion }), {
          name,
          description,
          displayOrder,
          isActive,
        }),
    ),
  createCompetitionSeries: (input) =>
    mutate('createCompetitionSeries', input, ({ seasonId, slug, title }) => {
      requireCondition(seasonId === season.id, 'NOT_FOUND');
      requireCondition(![...series.values()].some((row) => row.slug === slug), 'CONFLICT');
      return insert(series, { ...stamp(), id: crypto.randomUUID(), slug, title });
    }),
  updateCompetitionSeries: (input) =>
    mutate('updateCompetitionSeries', input, ({ id, expectedVersion, title }) =>
      save(series, edit(series, { id, expectedVersion }), { title }),
    ),
  createCompetition: (input) =>
    mutate('createCompetition', input, (values) => {
      const { seasonId, seriesId, editionKey, title, description, startsAt, endsAt, sportSlots } =
        values;
      requireCondition(seasonId === season.id && series.has(seriesId), 'NOT_FOUND');
      requireCondition(
        ![...editions.values()].some(
          (row) =>
            row.seriesId === seriesId && row.seasonId === seasonId && row.editionKey === editionKey,
        ),
        'CONFLICT',
      );
      requireCondition(
        dateWithin(startsAt, season.startsAt, season.endsAt) &&
          dateWithin(endsAt, season.startsAt, season.endsAt),
      );
      const row: CatalogAdmin<CompetitionEdition> = {
        ...stamp(),
        id: crypto.randomUUID(),
        seasonId,
        seriesId,
        editionKey,
        title,
        description,
        startsAt,
        endsAt,
        status: 'draft',
        sportSlots: [],
        publishedAt: null,
      };
      return insert(editions, { ...row, sportSlots: editionSlots(row, sportSlots) });
    }),
  updateCompetition: (input) =>
    mutate('updateCompetition', input, (values) => {
      const row = edit(editions, values);
      const { title, description, startsAt, endsAt, sportSlots } = values;
      requireCondition(row.status !== 'archived', 'CONFLICT');
      requireCondition(
        dateWithin(startsAt, season.startsAt, season.endsAt) &&
          dateWithin(endsAt, season.startsAt, season.endsAt),
      );
      requireCondition(
        ![...fixtures.values()].some(
          (fixture) =>
            fixture.competitionId === row.id && !dateWithin(fixture.scheduledAt, startsAt, endsAt),
        ),
        'CONFLICT',
      );
      return save(editions, row, {
        title,
        description,
        startsAt,
        endsAt,
        sportSlots: editionSlots(row, sportSlots),
      });
    }),
  publishCompetition: (input) =>
    mutate('publishCompetition', input, (values) => {
      const row = edit(editions, values);
      requireCondition(row.status === 'draft', 'CONFLICT');
      requireCondition(row.sportSlots.length);
      return save(editions, row, { status: 'published', publishedAt: now() });
    }),
  archiveCompetition: (input) =>
    mutate('archiveCompetition', input, (values) => {
      const row = edit(editions, values);
      requireCondition(row.status === 'published', 'CONFLICT');
      return save(editions, row, { status: 'archived' });
    }),
  createMatch: (input) =>
    mutate('createMatch', input, (values) => {
      const edition = existing(editions.get(values.competitionId));
      requireCondition(
        ![...fixtures.values()].some(
          (row) => row.competitionId === edition.id && row.fixtureKey === values.fixtureKey,
        ),
        'CONFLICT',
      );
      return insert(fixtures, {
        ...stamp(),
        ...validateFixture(edition, values),
        id: crypto.randomUUID(),
        competitionId: edition.id,
        fixtureKey: values.fixtureKey,
        status: 'scheduled',
        visibility: 'draft',
        publishedAt: null,
      });
    }),
  updateMatch: (input) =>
    mutate('updateMatch', input, (values) => {
      const { row, edition } = editableFixture(values);
      const fields = validateFixture(edition, values);
      const visibility = values.visibility ?? row.visibility;
      const publishing = row.visibility === 'draft' && visibility === 'published';
      const archiving = row.visibility === 'published' && visibility === 'archived';
      if (visibility !== row.visibility) {
        requireCondition(
          (publishing && edition.status === 'published') ||
            (archiving && row.status === 'cancelled' && values.reason),
          'CONFLICT',
        );
      }
      if (!sameTime(fields.scheduledAt, row.scheduledAt)) {
        requireCondition(row.status === 'scheduled', 'CONFLICT');
        requireCondition(row.visibility !== 'published' || values.reason);
      }
      requireCondition(
        visibility === 'draft' ||
          ['postponed', 'cancelled'].includes(row.status) ||
          fields.scheduledAt,
      );
      if (scoredFixtures.has(row.id) || row.status === 'completed' || row.status === 'cancelled') {
        requireCondition(
          fields.homeCollege.id === row.homeCollege.id &&
            fields.awayCollege.id === row.awayCollege.id &&
            fields.competitionSportId === row.competitionSportId,
          'CONFLICT',
        );
      }
      return save(fixtures, row, {
        ...fields,
        visibility,
        publishedAt: publishing ? now() : row.publishedAt,
      });
    }),
  updateMatchStatus: (input) =>
    mutate('updateMatchStatus', input, (values) => {
      const { row, edition } = editableFixture(values);
      const { status, reason } = values;
      requireCondition(allowedFixtureTransitions(row.status).includes(status), 'CONFLICT');
      const rescheduling = row.status === 'postponed' && status === 'scheduled';
      const scheduledAt = values.scheduledAt ?? row.scheduledAt;
      requireCondition(
        rescheduling
          ? scheduledAt && !sameTime(scheduledAt, row.scheduledAt)
          : sameTime(scheduledAt, row.scheduledAt),
      );
      if (
        ['cancelled', 'postponed'].includes(status) ||
        (row.status === 'scheduled' && status === 'completed') ||
        (rescheduling && row.visibility === 'published')
      )
        requireCondition(reason);
      if (status === 'live' || status === 'completed') requireCondition(scheduledAt);
      requireCondition(
        dateWithin(scheduledAt, season.startsAt, season.endsAt) &&
          dateWithin(scheduledAt, edition.startsAt, edition.endsAt),
      );
      return save(fixtures, row, { status, scheduledAt });
    }),
};
