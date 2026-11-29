import { z } from 'zod';
import {
  competitionSchema,
  fixtureSchema,
  seasonSchema,
  seriesSchema,
  sportSchema,
  parseSportsWrite,
  sportsFilters,
  validateSports,
  type sportsWrites,
  type CompetitionCommands,
  type CompetitionReads,
} from '@/data/contracts/sports';
import { dataError, getSupabaseClient } from './supabase';

const endpoints = {
  createSport: 'create_sport',
  updateSport: 'update_sport',
  createCompetitionSeries: 'create_competition_series',
  updateCompetitionSeries: 'update_competition_series',
  createCompetition: 'create_competition',
  updateCompetition: 'update_competition',
  publishCompetition: 'publish_competition',
  archiveCompetition: 'archive_competition',
  createMatch: 'create_match',
  updateMatch: 'update_match',
  updateMatchStatus: 'update_match_status',
} as const;
type ReadKind = 'sports' | 'series' | 'competitions' | 'matches';
export type SportsRpcFunctions = {
  [K in (typeof endpoints)[keyof typeof endpoints]]: {
    Args: { p_request_id: string; p_input: Record<string, unknown> };
    Returns: unknown;
  };
} & {
  read_sports_data: {
    Args: { p_kind: ReadKind; p_scope: 'public' | 'admin'; p_filters: Record<string, unknown> };
    Returns: unknown;
  };
};

async function read<T>(
  kind: ReadKind,
  filters: { scope?: 'public' | 'admin' } & Record<string, unknown>,
  schema: z.ZodType<T>,
) {
  const { scope = 'public', ...params } = filters;
  const { data, error, status } = await getSupabaseClient().rpc('read_sports_data', {
    p_kind: kind,
    p_scope: scope,
    p_filters: params,
  });
  if (error) throw dataError(error, status);
  return validateSports(
    z.object({ items: z.array(schema), nextCursor: z.string().nullable() }),
    data,
    'INTERNAL_ERROR',
  );
}
async function detail<T>(kind: ReadKind, input: unknown, schema: z.ZodType<T>) {
  const filters = validateSports(sportsFilters.detail, input);
  return (await read(kind, filters, schema)).items[0] ?? null;
}
const withVersion = { version: z.number().int().positive() };
const listedSport = sportSchema.extend({ version: withVersion.version.optional() });
const listedSeries = seriesSchema.extend({ version: withVersion.version.optional() });
const sportAdmin = sportSchema.extend(withVersion);
const seriesAdmin = seriesSchema.extend(withVersion);
const editionAdmin = competitionSchema.extend(withVersion);
const fixtureAdmin = fixtureSchema.extend(withVersion);

export const supabaseCompetitionReads: CompetitionReads = {
  async listSeasons() {
    const { data, error, status } = await getSupabaseClient()
      .from('seasons')
      .select('id,name,starts_at,ends_at,is_active,is_demo')
      .order('starts_at', { ascending: false });
    if (error) throw dataError(error, status);
    return validateSports(
      z.array(seasonSchema),
      data.map((row) => ({
        id: row.id,
        name: row.name,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        isActive: row.is_active,
        isDemo: row.is_demo,
      })),
      'INTERNAL_ERROR',
    );
  },
  listSports: (filter = {}) =>
    read('sports', validateSports(sportsFilters.sports, filter), listedSport),
  getSport: (input) => detail('sports', input, listedSport),
  listCompetitionSeries: (filter = {}) =>
    read('series', validateSports(sportsFilters.series, filter), listedSeries),
  listCompetitions: (filter = {}) =>
    read('competitions', validateSports(sportsFilters.competitions, filter), competitionSchema),
  getCompetition: (input) => detail('competitions', input, competitionSchema),
  listMatches: (filter = {}) =>
    read('matches', validateSports(sportsFilters.matches, filter), fixtureSchema),
  getMatch: (input) => detail('matches', input, fixtureSchema),
};

async function write<T>(name: keyof typeof sportsWrites, input: unknown, schema: z.ZodType<T>) {
  const { requestId, ...payload } = parseSportsWrite(name, input);
  const { data, error, status } = await getSupabaseClient().rpc(endpoints[name], {
    p_request_id: requestId,
    p_input: payload,
  });
  if (error) throw dataError(error, status);
  return validateSports(schema, data, 'INTERNAL_ERROR');
}
export const supabaseCompetitionCommands: CompetitionCommands = {
  createSport: (input) => write('createSport', input, sportAdmin),
  updateSport: (input) => write('updateSport', input, sportAdmin),
  createCompetitionSeries: (input) => write('createCompetitionSeries', input, seriesAdmin),
  updateCompetitionSeries: (input) => write('updateCompetitionSeries', input, seriesAdmin),
  createCompetition: (input) => write('createCompetition', input, editionAdmin),
  updateCompetition: (input) => write('updateCompetition', input, editionAdmin),
  publishCompetition: (input) => write('publishCompetition', input, editionAdmin),
  archiveCompetition: (input) => write('archiveCompetition', input, editionAdmin),
  createMatch: (input) => write('createMatch', input, fixtureAdmin),
  updateMatch: (input) => write('updateMatch', input, fixtureAdmin),
  updateMatchStatus: (input) => write('updateMatchStatus', input, fixtureAdmin),
};
