import type { z } from 'zod';
import type { ResultDashboardFilters, ResultDashboardPage } from './resultDashboard';
import type { PublicResultFilters, PublicResultPage } from './publicMatchResults';
import { RepositoryError, type RepositoryErrorCode } from './index';
import type {
  AdminMatchResult,
  CorrectMatchResultInput,
  MatchResultHistory,
  MatchResultHistoryInput,
  PublicMatchResult,
  PublishMatchResultInput,
  ResultMutationReceipt,
  SaveMatchScoreInput,
  ScoreProfile,
  ScoreProfileChange,
  ScoreProfileScope,
  ScoreProfileSuspension,
  SetScoreProfileActiveInput,
  SuspendScoreProfileInput,
} from '@/types/matchResults';

export interface MatchResultsRepository {
  listAdminDashboard(this: void, filters?: ResultDashboardFilters): Promise<ResultDashboardPage>;
  getPublishedResult(this: void, matchId: string): Promise<PublicMatchResult | null>;
  listPublishedResults(this: void, filters?: PublicResultFilters): Promise<PublicResultPage>;
  getAdminResult(this: void, matchId: string): Promise<AdminMatchResult | null>;
  listResultHistory(this: void, input: MatchResultHistoryInput): Promise<MatchResultHistory>;
  listScoreProfiles(this: void, input: ScoreProfileScope): Promise<ScoreProfile[]>;
  saveMatchScore(this: void, input: SaveMatchScoreInput): Promise<ResultMutationReceipt>;
  publishMatchResult(this: void, input: PublishMatchResultInput): Promise<ResultMutationReceipt>;
  correctMatchResult(this: void, input: CorrectMatchResultInput): Promise<ResultMutationReceipt>;
  setScoreProfileActive(this: void, input: SetScoreProfileActiveInput): Promise<ScoreProfileChange>;
  suspendScoreProfile(this: void, input: SuspendScoreProfileInput): Promise<ScoreProfileSuspension>;
}

export type MatchResultFailure =
  | 'MATCH_NOT_FOUND'
  | 'INVALID_SCORE'
  | 'INVALID_LIFECYCLE'
  | 'STALE_VERSION'
  | 'DUPLICATE_REQUEST'
  | 'REQUEST_PAYLOAD_MISMATCH'
  | 'SUSPENDED_PROFILE'
  | 'INVALID_PROFILE'
  | 'MISSING_CORRECTION_REASON'
  | 'INVALID_REASON'
  | 'RESULT_CONFLICT'
  | 'INVALID_RESULT_INPUT';

export class MatchResultRepositoryError extends RepositoryError {
  constructor(
    code: RepositoryErrorCode,
    readonly reason?: MatchResultFailure,
    readonly databaseCode?: string,
  ) {
    super(code);
    this.name = 'MatchResultRepositoryError';
  }
}

export function parseResultInput<T>(
  schema: z.ZodType<T>,
  value: unknown,
  operation?: keyof MatchResultsRepository,
): T {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const fields = parsed.error.issues.map(({ path }) => path[0]);
  let reason: MatchResultFailure = 'INVALID_RESULT_INPUT';
  if (fields.includes('homeScore') || fields.includes('awayScore')) reason = 'INVALID_SCORE';
  else if (fields.includes('profileId')) reason = 'INVALID_PROFILE';
  else if (fields.includes('reason')) {
    const supplied = (value as { reason?: unknown } | null)?.reason;
    reason =
      operation === 'correctMatchResult' &&
      (supplied == null || (typeof supplied === 'string' && !/\S/u.test(supplied)))
        ? 'MISSING_CORRECTION_REASON'
        : 'INVALID_REASON';
  }
  throw new MatchResultRepositoryError('VALIDATION_ERROR', reason);
}

export function parseResultResponse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new MatchResultRepositoryError('INTERNAL_ERROR');
  return parsed.data;
}
