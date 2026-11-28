import type {
  AuthRepository,
  ChampionshipRepository,
  EventsRepository,
  PointsRepository,
  SportsRepository,
  StudentRepository,
  AwardPointsInput,
} from '@/data/contracts';
import { DEFAULT_PERSONAL_POINTS } from '@/data/contracts';
import {
  demoAnnouncements,
  demoCompetitions,
  demoEvents,
  demoMatchResults,
  demoMatches,
  demoRankings,
  demoSports,
  demoStandings,
  demoTransactions,
  demoUsers,
} from '@/data/mocks/fixtures';
import type { Registration, UserRole } from '@/types/domain';

const pause = async () => Promise.resolve();
let activeRole: UserRole = 'student';
const registrations = new Map<string, Registration>();
export const mockAuth: AuthRepository = {
  async getCurrentUser() {
    await pause();
    return demoUsers[activeRole];
  },
  async switchDemoRole(role) {
    activeRole = role;
    await pause();
    return demoUsers[role];
  },
};
export const mockChampionship: ChampionshipRepository = {
  async getRankings() {
    await pause();
    return demoRankings;
  },
  async getCollege(slug) {
    await pause();
    return demoRankings.find((item) => item.college.slug === slug) ?? null;
  },
  async listTransactions(userId) {
    await pause();
    return demoTransactions.filter((item) => item.userId === userId);
  },
  async listStandings(seasonId, competitionId) {
    await pause();
    return demoStandings.filter(
      (standing) =>
        standing.seasonId === seasonId &&
        (competitionId === undefined || standing.competitionId === competitionId),
    );
  },
};
export const mockSports: SportsRepository = {
  async listSports() {
    await pause();
    return demoSports;
  },
  async listCompetitions() {
    await pause();
    return demoCompetitions;
  },
  async listMatches(competitionId) {
    await pause();
    return demoMatches.filter(
      (match) => competitionId === undefined || match.competitionId === competitionId,
    );
  },
  async getMatchResult(matchId) {
    await pause();
    return demoMatchResults.find((result) => result.matchId === matchId) ?? null;
  },
  async listAnnouncements(collegeSlug) {
    await pause();
    return demoAnnouncements.filter(
      (announcement) =>
        collegeSlug === undefined ||
        announcement.collegeSlug === null ||
        announcement.collegeSlug === collegeSlug,
    );
  },
};
export const mockEvents: EventsRepository = {
  async listEvents() {
    await pause();
    return demoEvents;
  },
  async getEvent(id) {
    await pause();
    return demoEvents.find((item) => item.id === id) ?? null;
  },
  async register(eventId, userId) {
    await pause();
    const key = `${eventId}:${userId}`;
    if (registrations.has(key)) throw new Error('Already registered.');
    const registration = {
      id: `reg-${registrations.size + 1}`,
      eventId,
      userId,
      status: 'registered' as const,
      createdAt: new Date().toISOString(),
    };
    registrations.set(key, registration);
    return registration;
  },
  async verifyAttendance() {
    await pause();
    throw new Error('Mock attendance verification is not implemented in the foundation.');
  },
  async submitResult() {
    await pause();
    throw new Error('Mock result submission is not implemented in the foundation.');
  },
};
export const mockPoints: PointsRepository = {
  async award(input: AwardPointsInput) {
    await pause();
    const existing = demoTransactions.find((item) => item.idempotencyKey === input.idempotencyKey);
    if (existing) return existing;
    const transaction = {
      id: `tx-${demoTransactions.length + 1}`,
      userId: input.userId,
      collegeSlug: 'shaw' as const,
      eventId: input.eventId,
      points: DEFAULT_PERSONAL_POINTS[input.action],
      reason: input.action,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
      isCorrection: Boolean(input.correctionOf),
    };
    demoTransactions.push(transaction);
    return transaction;
  },
};
export const mockStudent: StudentRepository = {
  async getStats(userId) {
    await pause();
    const history = demoTransactions.filter((item) => item.userId === userId);
    return {
      totalPoints: history.reduce((sum, item) => sum + item.points, 0),
      eventsAttended: history.filter((item) => item.reason === 'attend').length,
      volunteerHours: 0,
      categoryCounts: { sports: 1, arts: 1 },
    };
  },
  async getHistory(userId) {
    await pause();
    return demoTransactions.filter((item) => item.userId === userId);
  },
};
