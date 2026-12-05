import { z } from 'zod';
import { divisionKey, publicMatchResultSchema, resultEntityId } from '@/types/matchResults';
import { matchStatus } from './sports';

const names = z.strictObject({ en: z.string(), zh: z.string() });
const scheduledAt = z.iso.datetime({ offset: true });
const collegeId = z.union([z.guid(), z.string().regex(/^college-[0-9]+$/)]);
const college = z.strictObject({ id: collegeId, slug: z.string(), name: names });
const publicResultCursor = z.strictObject({ scheduledAt, matchId: resultEntityId });
export const publicResultFilters = z.strictObject({
  seasonId: resultEntityId.optional(),
  competitionId: resultEntityId.optional(),
  sportId: resultEntityId.optional(),
  collegeId: collegeId.optional(),
  status: matchStatus.optional(),
  cursor: publicResultCursor.optional(),
  limit: z.int().min(1).max(100).optional(),
});
const publicResultItem = z.strictObject({
  competition: z.strictObject({ id: resultEntityId, title: names }),
  sport: z.strictObject({ id: resultEntityId, name: names }),
  division: z.strictObject({ key: divisionKey, name: names.nullable() }),
  homeCollege: college,
  awayCollege: college,
  scheduledAt,
  venue: names.nullable(),
  result: publicMatchResultSchema,
});
export const publicResultPage = z.strictObject({
  items: z.array(publicResultItem),
  nextCursor: publicResultCursor.nullable(),
});

export type PublicResultCursor = z.infer<typeof publicResultCursor>;
export type PublicResultFilters = z.infer<typeof publicResultFilters>;
export type PublicResultItem = z.infer<typeof publicResultItem>;
export type PublicResultPage = z.infer<typeof publicResultPage>;

const key = ['sports-content', 'published-results'] as const;
export const publicResultKeys = {
  all: key,
  detail: (matchId: string) => [...key, 'detail', matchId] as const,
  list: (filters: Omit<PublicResultFilters, 'cursor'>) => [...key, 'list', filters] as const,
};
