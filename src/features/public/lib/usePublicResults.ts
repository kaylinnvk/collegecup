import { useQuery } from '@tanstack/react-query';
import { repositories } from '@/data/adapters';
import {
  publicResultKeys,
  type PublicResultCursor,
  type PublicResultItem,
} from '@/data/contracts/publicMatchResults';
import { collectPages } from './sportsRead';

/**
 * Published scores for one competition, keyed by match id. Keys live under the prefix the
 * result screens invalidate on publish, so a new score appears without a reload. A failed
 * read leaves scores out; fixtures themselves still render.
 */
export function useCompetitionResults(competitionId: string, enabled: boolean) {
  return useQuery({
    queryKey: publicResultKeys.list({ competitionId }),
    enabled,
    queryFn: async () => {
      const items = await collectPages<PublicResultItem, PublicResultCursor>((cursor) =>
        repositories.results.listPublishedResults({ competitionId, cursor }),
      );
      return new Map(items.map((item) => [item.result.matchId, item.result]));
    },
  });
}

export function useMatchResult(matchId: string, enabled: boolean) {
  return useQuery({
    queryKey: publicResultKeys.detail(matchId),
    enabled,
    queryFn: () => repositories.results.getPublishedResult(matchId),
  });
}
