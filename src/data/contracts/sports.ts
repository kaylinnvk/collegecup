import { z } from 'zod';
import { RepositoryError } from './index';

export const publicationStatus = z.enum(['draft', 'published', 'archived']);
export const matchStatus = z.enum(['scheduled', 'live', 'completed', 'postponed', 'cancelled']);
const scope = z.enum(['public', 'admin']);
const id = z.string().min(1).max(80);
const instant = z.iso.datetime({ offset: true });
const name = z.string().trim().min(1).max(120);
const text = z.string().trim().max(2000);
const key = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(60);
const names = z.strictObject({ en: name, zh: name });
const descriptions = z.strictObject({ en: text, zh: text });
const pairedText = descriptions.refine(({ en, zh }) => Boolean(en) === Boolean(zh));
const reason = z.string().trim().min(1).max(300);
const version = z.number().int().positive();
const mutation = { requestId: z.uuid() };
const edit = { ...mutation, id, expectedVersion: version };
const page = {
  scope: scope.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z
    .string()
    .regex(/^(?:0|[1-9][0-9]{0,7})$/)
    .optional(),
};

export const sportSchema = z.object({
  id,
  slug: key,
  name: names,
  description: pairedText,
  isActive: z.boolean(),
  displayOrder: z.number().int(),
  isDemo: z.boolean(),
  createdAt: instant,
  updatedAt: instant,
});
export const seriesSchema = z.object({
  id,
  slug: key,
  title: names,
  isDemo: z.boolean(),
  createdAt: instant,
  updatedAt: instant,
});
export const seasonSchema = z.object({
  id,
  name,
  startsAt: instant,
  endsAt: instant,
  isActive: z.boolean(),
  isDemo: z.boolean(),
});
const collegeSchema = z.object({ id, slug: key, name: names, isDemo: z.boolean() });
const slotInput = z.strictObject({
  id: id.optional(),
  sportId: id,
  divisionKey: key,
  divisionName: names.nullable(),
});
export const competitionSchema = z.object({
  id,
  seasonId: id,
  seriesId: id,
  editionKey: key,
  title: names,
  description: descriptions,
  sportSlots: z.array(
    z.object({ id, sport: sportSchema, divisionKey: key, divisionName: names.nullable() }),
  ),
  startsAt: instant.nullable(),
  endsAt: instant.nullable(),
  publishedAt: instant.nullable(),
  status: publicationStatus,
  updatedAt: instant,
  isDemo: z.boolean(),
  version: version.optional(),
});
export const fixtureSchema = z.object({
  id,
  competitionId: id,
  competitionSportId: id,
  fixtureKey: key,
  homeCollege: collegeSchema,
  awayCollege: collegeSchema,
  scheduledAt: instant.nullable(),
  venue: names.nullable(),
  status: matchStatus,
  visibility: publicationStatus,
  publishedAt: instant.nullable(),
  updatedAt: instant,
  isDemo: z.boolean(),
  version: version.optional(),
});

const slotList = z
  .array(slotInput)
  .max(30)
  .refine((slots) => {
    const pairs = slots.map(({ sportId, divisionKey }) => sportId + ':' + divisionKey);
    const existing = slots.flatMap((slot) => (slot.id ? [slot.id] : []));
    return new Set(pairs).size === pairs.length && new Set(existing).size === existing.length;
  });
const editionFields = {
  title: names,
  description: descriptions,
  startsAt: instant.nullable(),
  endsAt: instant.nullable(),
  sportSlots: slotList,
};
const withinDates = ({ startsAt, endsAt }: { startsAt: string | null; endsAt: string | null }) =>
  !startsAt || !endsAt || Date.parse(startsAt) < Date.parse(endsAt);
const fixtureFields = {
  competitionSportId: id,
  homeCollegeId: id,
  awayCollegeId: id,
  scheduledAt: instant.nullable(),
  venue: names.nullable(),
};
const distinctColleges = ({
  homeCollegeId,
  awayCollegeId,
}: {
  homeCollegeId: string;
  awayCollegeId: string;
}) => homeCollegeId !== awayCollegeId;
const sportFields = {
  name: names,
  description: pairedText,
  isActive: z.boolean(),
  displayOrder: z.number().int().min(0).max(10000),
};

export const sportsWrites = {
  createSport: z.strictObject({ ...mutation, seasonId: id, slug: key, ...sportFields }),
  updateSport: z.strictObject({ ...edit, ...sportFields }),
  createCompetitionSeries: z.strictObject({ ...mutation, seasonId: id, slug: key, title: names }),
  updateCompetitionSeries: z.strictObject({ ...edit, title: names }),
  createCompetition: z
    .strictObject({ ...mutation, ...editionFields, seasonId: id, seriesId: id, editionKey: key })
    .refine(withinDates)
    .refine((input) => input.sportSlots.every((slot) => !slot.id)),
  updateCompetition: z.strictObject({ ...edit, ...editionFields }).refine(withinDates),
  publishCompetition: z.strictObject(edit),
  archiveCompetition: z.strictObject({ ...edit, reason }),
  createMatch: z
    .strictObject({ ...mutation, ...fixtureFields, competitionId: id, fixtureKey: key })
    .refine(distinctColleges),
  updateMatch: z
    .strictObject({
      ...edit,
      ...fixtureFields,
      visibility: publicationStatus.optional(),
      reason: reason.optional(),
    })
    .refine(distinctColleges),
  updateMatchStatus: z.strictObject({
    ...edit,
    status: matchStatus,
    scheduledAt: instant.optional(),
    reason: reason.optional(),
  }),
};

export const sportsFilters = {
  sports: z.strictObject(page),
  series: z.strictObject(page),
  competitions: z.strictObject({
    ...page,
    seasonId: id.optional(),
    sportId: id.optional(),
    status: publicationStatus.optional(),
  }),
  matches: z
    .strictObject({
      ...page,
      seasonId: id.optional(),
      competitionId: id.optional(),
      status: matchStatus.optional(),
      collegeId: id.optional(),
      from: instant.optional(),
      to: instant.optional(),
    })
    .refine((input) => !input.from || !input.to || Date.parse(input.from) <= Date.parse(input.to)),
  detail: z.strictObject({ id, scope: scope.optional() }),
};

export function validateSports<T>(
  schema: z.ZodType<T>,
  input: unknown,
  code: 'VALIDATION_ERROR' | 'INTERNAL_ERROR' = 'VALIDATION_ERROR',
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new RepositoryError(code);
  return parsed.data;
}

export type CatalogSport = z.infer<typeof sportSchema>;
export type CompetitionSeries = z.infer<typeof seriesSchema>;
export type CompetitionEdition = z.infer<typeof competitionSchema>;
export type Fixture = z.infer<typeof fixtureSchema>;
export type CompetitionSeason = z.infer<typeof seasonSchema>;
export type SportSlotInput = z.infer<typeof slotInput>;
export type CompetitionFilter = z.infer<typeof sportsFilters.competitions>;
export type MatchFilter = z.infer<typeof sportsFilters.matches>;
export type CatalogFilter = z.infer<typeof sportsFilters.sports>;
export type SportsDetail = z.infer<typeof sportsFilters.detail>;
export type SportsPage<T> = { items: T[]; nextCursor: string | null };
export type CatalogAdmin<T> = T & { version: number };
type Writes = typeof sportsWrites;
export type SportsWrite<K extends keyof Writes> = z.output<Writes[K]>;
export function parseSportsWrite<K extends keyof Writes>(
  action: K,
  input: unknown,
): SportsWrite<K> {
  const parsed = sportsWrites[action].safeParse(input);
  if (!parsed.success) throw new RepositoryError('VALIDATION_ERROR');
  return parsed.data as SportsWrite<K>;
}

export interface CompetitionReads {
  listSeasons(this: void): Promise<CompetitionSeason[]>;
  listSports(
    this: void,
    filter?: CatalogFilter,
  ): Promise<SportsPage<CatalogSport & { version?: number }>>;
  getSport(this: void, input: SportsDetail): Promise<(CatalogSport & { version?: number }) | null>;
  listCompetitionSeries(
    this: void,
    filter?: CatalogFilter,
  ): Promise<SportsPage<CompetitionSeries & { version?: number }>>;
  listCompetitions(this: void, filter?: CompetitionFilter): Promise<SportsPage<CompetitionEdition>>;
  getCompetition(this: void, input: SportsDetail): Promise<CompetitionEdition | null>;
  listMatches(this: void, filter?: MatchFilter): Promise<SportsPage<Fixture>>;
  getMatch(this: void, input: SportsDetail): Promise<Fixture | null>;
}

type WriteOutputs = {
  createSport: CatalogSport;
  updateSport: CatalogSport;
  createCompetitionSeries: CompetitionSeries;
  updateCompetitionSeries: CompetitionSeries;
  createCompetition: CompetitionEdition;
  updateCompetition: CompetitionEdition;
  publishCompetition: CompetitionEdition;
  archiveCompetition: CompetitionEdition;
  createMatch: Fixture;
  updateMatch: Fixture;
  updateMatchStatus: Fixture;
};
export type CompetitionCommands = {
  [K in keyof Writes]: (
    this: void,
    input: SportsWrite<K>,
  ) => Promise<CatalogAdmin<WriteOutputs[K]>>;
};

export function allowedFixtureTransitions(status: Fixture['status']): Fixture['status'][] {
  switch (status) {
    case 'scheduled':
      return ['live', 'completed', 'postponed', 'cancelled'];
    case 'live':
      return ['completed', 'postponed', 'cancelled'];
    case 'postponed':
      return ['scheduled', 'cancelled'];
    default:
      return [];
  }
}
