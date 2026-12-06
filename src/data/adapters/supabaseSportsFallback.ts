import type { CompetitionReads } from '@/data/contracts/sports';
import { mockCompetitionReads } from './mockCompetitions';
import { supabaseCompetitionReads } from './supabaseSports';

const canUseFallback = (input?: { scope?: string; cursor?: string }) =>
  input?.scope !== 'admin' && !input?.cursor;

/**
 * Preserve Supabase as the source of truth while retaining the established public catalogue for
 * an intentionally empty hosted database. Errors deliberately propagate to the query boundary.
 */
export const supabaseCompetitionReadsWithFallback: CompetitionReads = {
  async listSeasons() {
    const rows = await supabaseCompetitionReads.listSeasons();
    return rows.length ? rows : mockCompetitionReads.listSeasons();
  },
  async listSports(input = {}) {
    const page = await supabaseCompetitionReads.listSports(input);
    return page.items.length || !canUseFallback(input) ? page : mockCompetitionReads.listSports(input);
  },
  async getSport(input) {
    const row = await supabaseCompetitionReads.getSport(input);
    return row || !canUseFallback(input) ? row : mockCompetitionReads.getSport(input);
  },
  async listCompetitionSeries(input = {}) {
    const page = await supabaseCompetitionReads.listCompetitionSeries(input);
    return page.items.length || !canUseFallback(input)
      ? page
      : mockCompetitionReads.listCompetitionSeries(input);
  },
  async listCompetitions(input = {}) {
    const page = await supabaseCompetitionReads.listCompetitions(input);
    return page.items.length || !canUseFallback(input)
      ? page
      : mockCompetitionReads.listCompetitions(input);
  },
  async getCompetition(input) {
    const row = await supabaseCompetitionReads.getCompetition(input);
    return row || !canUseFallback(input) ? row : mockCompetitionReads.getCompetition(input);
  },
  async listMatches(input = {}) {
    const page = await supabaseCompetitionReads.listMatches(input);
    return page.items.length || !canUseFallback(input) ? page : mockCompetitionReads.listMatches(input);
  },
  async getMatch(input) {
    const row = await supabaseCompetitionReads.getMatch(input);
    return row || !canUseFallback(input) ? row : mockCompetitionReads.getMatch(input);
  },
};
