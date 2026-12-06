import type {
  AuthRepository,
  AccountAdminRepository,
  ChampionshipRepository,
  EventsRepository,
  PointsRepository,
  ProfileRepository,
  SessionInfo,
  SportsRepository,
  StudentRepository,
  AwardPointsInput,
} from '@/data/contracts';
import { DEFAULT_PERSONAL_POINTS, RepositoryError } from '@/data/contracts';
import { COLLEGES, DEMO_ROLES } from '@/constants/product';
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
import type { Registration, UserProfile, UserRole } from '@/types/domain';

const pause = async () => Promise.resolve();
const demoSessionKey = 'college-cup-demo-session';
const savedRole = localStorage.getItem(demoSessionKey);
let activeRole =
  savedRole === 'signed-out' ? null : (DEMO_ROLES.find((role) => role === savedRole) ?? 'student');
const sessionListeners = new Set<(session: SessionInfo | null) => void>();
const profiles = new Map<string, UserProfile>(
  Object.values(demoUsers).map((user) => {
    const college = COLLEGES.find(({ slug }) => slug === user.collegeSlug);
    return [
      user.id,
      {
        id: user.id,
        displayName: user.name,
        role: user.role,
        collegeId: college?.id ?? null,
        affiliationVerifiedAt: college ? '2026-11-24T00:00:00Z' : null,
        requestedCollegeId: null,
        affiliationRequestedAt: null,
        updatedAt: '2026-11-24T00:00:00Z',
        version: 1,
      },
    ];
  }),
);
function currentSession(): SessionInfo | null {
  return activeRole ? { userId: demoUsers[activeRole].id, expiresAt: null } : null;
}
function setDemoRole(role: UserRole | null) {
  activeRole = role;
  localStorage.setItem(demoSessionKey, role ?? 'signed-out');
  const session = currentSession();
  sessionListeners.forEach((listener) => listener(session));
  return session;
}
function currentProfile() {
  const session = currentSession();
  const profile = session && profiles.get(session.userId);
  if (!profile) throw new RepositoryError('UNAUTHENTICATED');
  return profile;
}
function editableProfile(id: string, version: number) {
  const profile = profiles.get(id);
  if (!profile) throw new RepositoryError('NOT_FOUND');
  if (profile.version !== version) throw new RepositoryError('CONFLICT');
  return profile;
}
function saveProfile(profile: UserProfile, fields: Partial<UserProfile>) {
  const updated = {
    ...profile,
    ...fields,
    updatedAt: new Date().toISOString(),
    version: profile.version + 1,
  };
  profiles.set(profile.id, updated);
  return updated;
}
function requireDemoAdmin(targetId?: string) {
  const actor = currentProfile();
  if (actor.role !== 'administrator' || actor.id === targetId)
    throw new RepositoryError('FORBIDDEN');
}
const registrations = new Map<string, Registration>();
export const mockAuth: AuthRepository = {
  async signUp() {
    await pause();
    return { state: 'confirmation_required' };
  },
  async signIn({ email, password }) {
    await pause();
    const role = DEMO_ROLES.find((item) => demoUsers[item].email === email.trim().toLowerCase());
    if (!role || password !== 'collegecup-demo') throw new RepositoryError('UNAUTHENTICATED');
    return setDemoRole(role)!;
  },
  async signOut() {
    await pause();
    setDemoRole(null);
  },
  async getCurrentUser() {
    await pause();
    const session = currentSession();
    return session ? (profiles.get(session.userId) ?? null) : null;
  },
  async getSession() {
    await pause();
    return currentSession();
  },
  subscribe(listener) {
    sessionListeners.add(listener);
    return () => sessionListeners.delete(listener);
  },
};
export async function switchDemoRole(role: UserRole) {
  await pause();
  setDemoRole(role);
  return currentProfile();
}
export const mockProfile: ProfileRepository = {
  async getProfile() {
    await pause();
    return currentProfile();
  },
  async listColleges() {
    await pause();
    return COLLEGES;
  },
  async updateProfile({ id, displayName, expectedVersion }) {
    await pause();
    if (currentProfile().id !== id) throw new RepositoryError('FORBIDDEN');
    const name = displayName.trim();
    if (!name || name.length > 80) throw new RepositoryError('VALIDATION_ERROR');
    return saveProfile(editableProfile(id, expectedVersion), { displayName: name });
  },
  async requestAffiliation({ id, collegeId, expectedVersion }) {
    await pause();
    if (currentProfile().id !== id) throw new RepositoryError('FORBIDDEN');
    const profile = editableProfile(id, expectedVersion);
    if (!COLLEGES.some((college) => college.id === collegeId))
      throw new RepositoryError('NOT_FOUND');
    if (profile.collegeId === collegeId)
      throw new RepositoryError('CONFLICT');
    return saveProfile(profile, {
      collegeId,
      affiliationVerifiedAt: new Date().toISOString(),
      requestedCollegeId: null,
      affiliationRequestedAt: null,
    });
  },
};
export const mockAccountAdmin: AccountAdminRepository = {
  async listUsers({ cursor, role, pendingAffiliation } = {}) {
    await pause();
    requireDemoAdmin();
    return {
      items: [...profiles.values()]
        .filter(
          (profile) =>
            (!cursor || profile.id > cursor) &&
            (!role || profile.role === role) &&
            (pendingAffiliation === undefined ||
              (profile.requestedCollegeId !== null) === pendingAffiliation),
        )
        .sort((left, right) => left.id.localeCompare(right.id)),
      nextCursor: null,
    };
  },
  async listPendingAffiliations() {
    await pause();
    requireDemoAdmin();
    return {
      items: [...profiles.values()].filter((profile) => profile.requestedCollegeId !== null),
      nextCursor: null,
    };
  },
  async verifyAffiliation({ id, collegeId, decision, reason, expectedVersion }) {
    await pause();
    requireDemoAdmin(id);
    const profile = editableProfile(id, expectedVersion);
    if (!reason.trim() || reason.trim().length > 300) throw new RepositoryError('VALIDATION_ERROR');
    if (collegeId !== profile.requestedCollegeId) throw new RepositoryError('CONFLICT');
    return saveProfile(profile, {
      ...(decision === 'approve'
        ? { collegeId, affiliationVerifiedAt: new Date().toISOString() }
        : {}),
      requestedCollegeId: null,
      affiliationRequestedAt: null,
    });
  },
  async updateUserRole({ id, role, reason, expectedVersion }) {
    await pause();
    requireDemoAdmin(id);
    if (!reason.trim() || reason.trim().length > 300) throw new RepositoryError('VALIDATION_ERROR');
    const profile = editableProfile(id, expectedVersion);
    if (profile.role === role) throw new RepositoryError('CONFLICT');
    return saveProfile(profile, { role });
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
