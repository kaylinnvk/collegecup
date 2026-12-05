import type {
  Announcement,
  College,
  Competition,
  Event,
  Match,
  LegacyMatchResult,
  PointTransaction,
  Ranking,
  Registration,
  Sport,
  Standing,
  StudentStats,
  UserProfile,
  UserRole,
} from '@/types/domain';

export interface AuthRepository {
  signUp(this: void, input: Credentials): Promise<SignUpOutcome>;
  signIn(this: void, input: Credentials): Promise<SessionInfo>;
  signOut(this: void): Promise<void>;
  getCurrentUser(this: void): Promise<UserProfile | null>;
  getSession(this: void): Promise<SessionInfo | null>;
  subscribe(this: void, listener: (session: SessionInfo | null) => void): () => void;
}
export interface Credentials {
  email: string;
  password: string;
}
export interface SessionInfo {
  userId: string;
  expiresAt: string | null;
}
export type SignUpOutcome =
  { state: 'confirmation_required' } | { state: 'signed_in'; session: SessionInfo };

export interface VersionedProfile {
  id: string;
  expectedVersion: number;
  requestId: string;
}
export interface VerifyAffiliation extends VersionedProfile {
  collegeId: string;
  decision: 'approve' | 'reject';
  reason: string;
}
export interface AffiliationCursor {
  requestedAt: string;
  profileId: string;
}
export interface UserFilter {
  cursor?: string;
  role?: UserRole;
  pendingAffiliation?: boolean;
}
export interface ProfileRepository {
  getProfile(this: void): Promise<UserProfile>;
  updateProfile(
    this: void,
    input: VersionedProfile & { displayName: string },
  ): Promise<UserProfile>;
  requestAffiliation(
    this: void,
    input: VersionedProfile & { collegeId: string },
  ): Promise<UserProfile>;
  listColleges(this: void): Promise<College[]>;
}
export interface AccountAdminRepository {
  listUsers(
    this: void,
    filter?: UserFilter,
  ): Promise<{
    items: UserProfile[];
    nextCursor: string | null;
  }>;
  listPendingAffiliations(
    this: void,
    cursor?: AffiliationCursor,
  ): Promise<{
    items: UserProfile[];
    nextCursor: AffiliationCursor | null;
  }>;
  verifyAffiliation(this: void, input: VerifyAffiliation): Promise<UserProfile>;
  updateUserRole(
    this: void,
    input: VersionedProfile & { role: UserRole; reason: string },
  ): Promise<UserProfile>;
}
export type RepositoryErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'INTERNAL_ERROR';

export class RepositoryError extends Error {
  constructor(public readonly code: RepositoryErrorCode) {
    super(code);
    this.name = 'RepositoryError';
  }
}
export interface ChampionshipRepository {
  getRankings(): Promise<Ranking[]>;
  getCollege(slug: string): Promise<Ranking | null>;
  listTransactions(userId: string): Promise<PointTransaction[]>;
  listStandings(seasonId: string, competitionId?: string): Promise<Standing[]>;
}
/** Read-only sports content required by public, student, and management surfaces. */
export interface SportsRepository {
  listSports(): Promise<Sport[]>;
  listCompetitions(): Promise<Competition[]>;
  listMatches(competitionId?: string): Promise<Match[]>;
  getMatchResult(matchId: string): Promise<LegacyMatchResult | null>;
  listAnnouncements(collegeSlug?: string): Promise<Announcement[]>;
}
export interface EventsRepository {
  listEvents(): Promise<Event[]>;
  getEvent(id: string): Promise<Event | null>;
  register(eventId: string, userId: string): Promise<Registration>;
  verifyAttendance(registrationId: string): Promise<void>;
  submitResult(eventId: string, payload: unknown): Promise<void>;
}
export interface PointsRepository {
  award(input: AwardPointsInput): Promise<PointTransaction>;
}
export interface StudentRepository {
  getStats(userId: string): Promise<StudentStats>;
  getHistory(userId: string): Promise<PointTransaction[]>;
}
export interface AwardPointsInput {
  userId: string;
  eventId: string | null;
  action: PointAction;
  idempotencyKey: string;
  correctionOf?: string;
}
export type PointAction =
  'attend' | 'participate' | 'volunteer' | 'organize' | 'third' | 'second' | 'first';
export const DEFAULT_PERSONAL_POINTS: Record<PointAction, number> = {
  attend: 10,
  participate: 20,
  volunteer: 20,
  organize: 30,
  third: 50,
  second: 75,
  first: 100,
};
export interface ChampionshipScoreInput {
  achievementScore: number | null;
  participationScore: number | null;
}
export function calculateChampionshipScore(input: ChampionshipScoreInput): number | null {
  if (input.achievementScore === null || input.participationScore === null) return null;
  if ([input.achievementScore, input.participationScore].some((value) => value < 0 || value > 100))
    throw new RangeError('Score components must be between 0 and 100.');
  return Math.round((0.6 * input.achievementScore + 0.4 * input.participationScore) * 100) / 100;
}
