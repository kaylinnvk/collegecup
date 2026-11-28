import type {
  Announcement,
  Competition,
  Event,
  Match,
  MatchResult,
  PointTransaction,
  Ranking,
  Registration,
  Sport,
  Standing,
  StudentStats,
  User,
  UserRole,
} from '@/types/domain';

export interface AuthRepository {
  getCurrentUser(): Promise<User | null>;
  switchDemoRole(role: UserRole): Promise<User>;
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
  getMatchResult(matchId: string): Promise<MatchResult | null>;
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
