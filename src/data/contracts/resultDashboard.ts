import { z } from 'zod';
import { divisionKey, resultEntityId, resultInteger, revisionNumber } from '@/types/matchResults';
import { fixtureSchema, publicationStatus } from './sports';

const names = z.object({ en: z.string(), zh: z.string() });
export const dashboardResultStatus = z.enum(['none', 'draft', 'provisional', 'published']);
export const resultDashboardFilters = z.strictObject({
  matchId: resultEntityId.optional(),
  seasonId: resultEntityId.optional(),
  competitionId: resultEntityId.optional(),
  sportId: resultEntityId.optional(),
  collegeId: z.union([z.guid(), z.string().regex(/^college-[0-9]+$/)]).optional(),
  status: dashboardResultStatus.optional(),
  search: z.string().trim().max(120).optional(),
  cursor: resultInteger.optional(),
  limit: z.int().min(1).max(100).optional(),
});
export const resultDashboardRow = z.strictObject({
  fixture: fixtureSchema.extend({ version: revisionNumber }),
  competitionTitle: names,
  editionStatus: publicationStatus,
  sportId: resultEntityId,
  sportName: names,
  divisionKey,
  divisionName: names.nullable(),
  status: dashboardResultStatus,
  profileId: z.guid().nullable(),
  profilePinned: z.boolean(),
  profileStatus: z.enum(['missing', 'approved', 'suspended']),
  eligible: z.boolean(),
  publishedScore: z.strictObject({ homeScore: resultInteger, awayScore: resultInteger }).nullable(),
});
export const resultDashboardPage = z.strictObject({
  items: z.array(resultDashboardRow),
  nextCursor: resultInteger.nullable(),
  counts: z.strictObject({
    eligible: z.int().nonnegative(),
    awaiting: z.int().nonnegative(),
    provisional: z.int().nonnegative(),
    published: z.int().nonnegative(),
    review: z.int().nonnegative(),
  }),
});
export type ResultDashboardFilters = z.infer<typeof resultDashboardFilters>;
export type ResultDashboardRow = z.infer<typeof resultDashboardRow>;
export type ResultDashboardPage = z.infer<typeof resultDashboardPage>;
