import { z } from 'zod';
import { publicResultFilters, publicResultPage } from '@/data/contracts/publicMatchResults';
import { resultDashboardFilters, resultDashboardPage } from '@/data/contracts/resultDashboard';
import {
  MatchResultRepositoryError,
  parseResultInput,
  parseResultResponse,
  type MatchResultFailure,
  type MatchResultsRepository,
} from '@/data/contracts/matchResults';
import {
  adminMatchResultSchema,
  historyInputSchema,
  matchResultHistorySchema,
  matchResultWrites,
  profileScopeSchema,
  publicMatchResultSchema,
  scoreProfileChangeSchema,
  scoreProfileSchema,
  scoreProfileSuspensionSchema,
} from '@/types/matchResults';
import { dataError, getSupabaseClient } from './supabase';

const endpoints = {
  saveMatchScore: 'save_match_score',
  publishMatchResult: 'publish_match_result',
  correctMatchResult: 'correct_match_result',
  setScoreProfileActive: 'set_match_score_profile_active',
  suspendScoreProfile: 'suspend_match_score_profile',
} as const;
type ResultCommand = keyof typeof endpoints;
export type MatchResultRpcFunctions = {
  [K in (typeof endpoints)[ResultCommand]]: {
    Args: { p_request_id: string; p_input: Record<string, unknown> };
    Returns: unknown;
  };
} & {
  list_published_match_results: { Args: { p_filters: Record<string, unknown> }; Returns: unknown };
  read_admin_match_result_dashboard: {
    Args: { p_filters: Record<string, unknown> };
    Returns: unknown;
  };
  read_match_result: {
    Args: { p_match_id: string; p_scope: 'public' | 'admin' };
    Returns: unknown;
  };
  list_match_result_revisions: {
    Args: { p_match_id: string; p_before_revision_no?: number; p_limit?: number };
    Returns: unknown;
  };
  list_match_score_profiles: {
    Args: { p_sport_id: string; p_division_key: string };
    Returns: unknown;
  };
};

function resultError(
  error: { code?: string },
  status: number,
  operation: keyof MatchResultsRepository,
) {
  const code =
    status === 401 && error.code !== 'PT403' ? 'UNAUTHENTICATED' : dataError(error, status).code;
  const profiles =
    operation === 'listScoreProfiles' ||
    operation === 'setScoreProfileActive' ||
    operation === 'suspendScoreProfile';
  let reason: MatchResultFailure | undefined;
  if (code === 'NOT_FOUND') reason = profiles ? 'INVALID_PROFILE' : 'MATCH_NOT_FOUND';
  else if (error.code === '23505') reason = 'DUPLICATE_REQUEST';
  else if (code === 'CONFLICT') reason = 'RESULT_CONFLICT';
  else if (code === 'VALIDATION_ERROR') reason = 'INVALID_RESULT_INPUT';
  return new MatchResultRepositoryError(code, reason, error.code);
}

const profileFields = scoreProfileSchema.shape;
const profileRow = z.strictObject({
  id: profileFields.id,
  sport_id: z.guid(),
  division_key: profileFields.divisionKey,
  version: profileFields.version,
  score_format: profileFields.scoreFormat,
  units: profileFields.units,
  min_score: profileFields.minScore,
  max_score: profileFields.maxScore,
  allow_ties: profileFields.allowTies,
  allow_provisional: profileFields.allowProvisional,
  allow_final: profileFields.allowFinal,
  approval_ref: profileFields.approvalRef,
  is_active: profileFields.isActive,
  is_demo: profileFields.isDemo,
  created_at: profileFields.createdAt,
  activation_state_version: profileFields.activationStateVersion,
  suspended_at: profileFields.suspendedAt,
});

const profilesSchema = z.array(
  profileRow.transform((row) => ({
    id: row.id,
    sportId: row.sport_id,
    divisionKey: row.division_key,
    version: row.version,
    scoreFormat: row.score_format,
    units: row.units,
    minScore: row.min_score,
    maxScore: row.max_score,
    allowTies: row.allow_ties,
    allowProvisional: row.allow_provisional,
    allowFinal: row.allow_final,
    approvalRef: row.approval_ref,
    isActive: row.is_active,
    isDemo: row.is_demo,
    createdAt: row.created_at,
    activationStateVersion: row.activation_state_version,
    suspendedAt: row.suspended_at,
  })),
);

async function read<T>(matchId: string, scope: 'public' | 'admin', schema: z.ZodType<T>) {
  const p_match_id = parseResultInput(z.guid(), matchId);
  const { data, error, status } = await getSupabaseClient().rpc('read_match_result', {
    p_match_id,
    p_scope: scope,
  });
  if (error)
    throw resultError(error, status, scope === 'public' ? 'getPublishedResult' : 'getAdminResult');
  return parseResultResponse(schema, data);
}

async function write<T>(operation: ResultCommand, input: unknown, schema: z.ZodType<T>) {
  const command = parseResultInput(
    matchResultWrites[operation] as z.ZodType<z.output<(typeof matchResultWrites)[ResultCommand]>>,
    input,
    operation,
  );
  const { requestId, ...payload } = command;
  if ('matchId' in payload) parseResultInput(z.guid(), payload.matchId);
  const { data, error, status } = await getSupabaseClient().rpc(endpoints[operation], {
    p_request_id: requestId,
    p_input: payload,
  });
  if (error) throw resultError(error, status, operation);
  return parseResultResponse(schema, data);
}

export const supabaseMatchResults: MatchResultsRepository = {
  async listAdminDashboard(input = {}) {
    const filters = parseResultInput(resultDashboardFilters, input);
    for (const id of [
      filters.matchId,
      filters.seasonId,
      filters.competitionId,
      filters.sportId,
      filters.collegeId,
    ]) {
      if (id !== undefined) parseResultInput(z.guid(), id);
    }
    const { data, error, status } = await getSupabaseClient().rpc(
      'read_admin_match_result_dashboard',
      {
        p_filters: filters,
      },
    );
    if (error) throw resultError(error, status, 'listAdminDashboard');
    return parseResultResponse(resultDashboardPage, data);
  },
  getPublishedResult: (id) => read(id, 'public', publicMatchResultSchema.nullable()),
  async listPublishedResults(input = {}) {
    const filters = parseResultInput(publicResultFilters, input);
    for (const id of [
      filters.seasonId,
      filters.competitionId,
      filters.sportId,
      filters.collegeId,
      filters.cursor?.matchId,
    ]) {
      if (id !== undefined) parseResultInput(z.guid(), id);
    }
    const { data, error, status } = await getSupabaseClient().rpc('list_published_match_results', {
      p_filters: filters,
    });
    if (error) throw resultError(error, status, 'listPublishedResults');
    return parseResultResponse(publicResultPage, data);
  },
  getAdminResult: (id) => read(id, 'admin', adminMatchResultSchema.nullable()),
  async listResultHistory(input) {
    const { matchId, beforeRevisionNo, limit } = parseResultInput(historyInputSchema, input);
    const p_match_id = parseResultInput(z.guid(), matchId);
    const { data, error, status } = await getSupabaseClient().rpc('list_match_result_revisions', {
      p_match_id,
      ...(beforeRevisionNo !== undefined && { p_before_revision_no: beforeRevisionNo }),
      ...(limit !== undefined && { p_limit: limit }),
    });
    if (error) throw resultError(error, status, 'listResultHistory');
    return parseResultResponse(matchResultHistorySchema, data);
  },
  async listScoreProfiles(input) {
    const { sportId, divisionKey } = parseResultInput(profileScopeSchema, input);
    const p_sport_id = parseResultInput(z.guid(), sportId);
    const { data, error, status } = await getSupabaseClient().rpc('list_match_score_profiles', {
      p_sport_id,
      p_division_key: divisionKey,
    });
    if (error) throw resultError(error, status, 'listScoreProfiles');
    return parseResultResponse(profilesSchema, data);
  },
  saveMatchScore: (input) => write('saveMatchScore', input, adminMatchResultSchema),
  publishMatchResult: (input) => write('publishMatchResult', input, adminMatchResultSchema),
  correctMatchResult: (input) => write('correctMatchResult', input, adminMatchResultSchema),
  setScoreProfileActive: (input) => write('setScoreProfileActive', input, scoreProfileChangeSchema),
  suspendScoreProfile: (input) => write('suspendScoreProfile', input, scoreProfileSuspensionSchema),
};
