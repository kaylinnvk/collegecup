import { z } from 'zod';
import type { ChampionshipRepository } from '@/data/contracts';
import { collegeSlugs, type Ranking } from '@/types/domain';
import { dataError, getSupabaseClient } from './supabase';
import { mockChampionship } from './mock';

const snapshot = z.object({
  rows: z.array(
    z.object({
      college: z.object({
        id: z.uuid(),
        slug: z.enum(collegeSlugs),
        name: z.object({ en: z.string(), zh: z.string() }),
      }),
      certifiedPoints: z.string().nullable(),
      rank: z.number().int().positive().nullable(),
    }),
  ),
});

async function getRankings(): Promise<Ranking[]> {
  const client = getSupabaseClient();
  const { data: season, error: seasonError, status: seasonStatus } = await client
    .from('seasons')
    .select('id,is_demo')
    .eq('is_active', true)
    .maybeSingle();
  if (seasonError) throw dataError(seasonError, seasonStatus);
  if (!season) return mockChampionship.getRankings();

  const { data, error, status } = await client.rpc('read_championship_standings', {
    p_filters: { seasonId: season.id, kind: 'season' },
  });
  if (error) throw dataError(error, status);
  const rankings = snapshot.parse(data).rows.map((row) => ({
    college: {
      id: row.college.id,
      slug: row.college.slug,
      nameEn: row.college.name.en,
      nameZh: row.college.name.zh,
      isDemo: season.is_demo,
    },
    achievementScore: null,
    participationScore: null,
    championshipScore: row.certifiedPoints === null ? null : Number(row.certifiedPoints),
    rank: row.rank,
    isDemo: season.is_demo,
  }));
  return rankings.length ? rankings : mockChampionship.getRankings();
}

function unavailable(): Promise<never> {
  return Promise.reject(new Error('This operation is not available in the public standings reader.'));
}

export const supabaseChampionship: ChampionshipRepository = {
  getRankings,
  async getCollege(slug) {
    return (await getRankings()).find((item) => item.college.slug === slug) ?? null;
  },
  listTransactions: unavailable,
  listStandings: unavailable,
};
