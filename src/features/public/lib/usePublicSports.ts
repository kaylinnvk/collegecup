import { useQuery } from '@tanstack/react-query';
import { repositories } from '@/data/adapters';
import type { Fixture } from '@/data/contracts/sports';
import { collectPages, publicKeys } from './sportsRead';

/** Every published competition, with cursor pages merged. */
export function useCompetitions() {
  return useQuery({
    queryKey: publicKeys.competitions,
    queryFn: () => collectPages((cursor) => repositories.sports.listCompetitions({ cursor })),
  });
}

export function useCompetition(id: string, enabled = true) {
  return useQuery({
    queryKey: publicKeys.competition(id),
    enabled,
    queryFn: () => repositories.sports.getCompetition({ id }),
  });
}

export function useCompetitionFixtures(competitionId: string, enabled: boolean) {
  return useQuery({
    queryKey: publicKeys.fixtures(`competition:${competitionId}`),
    enabled,
    queryFn: () =>
      collectPages((cursor) => repositories.sports.listMatches({ competitionId, cursor })),
  });
}

/** Fixtures across all competitions that are live or still to be played. */
export function useOpenFixtures(status: Extract<Fixture['status'], 'live' | 'scheduled'>) {
  return useQuery({
    queryKey: publicKeys.fixtures(`status:${status}`),
    queryFn: () => collectPages((cursor) => repositories.sports.listMatches({ status, cursor })),
  });
}

export function useMatch(id: string) {
  return useQuery({
    queryKey: publicKeys.match(id),
    queryFn: () => repositories.sports.getMatch({ id }),
  });
}
