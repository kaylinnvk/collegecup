export const collegeSlugs = [
  'shaw',
  'diligentia',
  'muse',
  'harmonia',
  'ling',
  'minerva',
  'duan-family',
  'eighth',
] as const;
export type CollegeSlug = (typeof collegeSlugs)[number];

export const categories = [
  'sports',
  'knowledge',
  'arts',
  'community',
  'sustainability',
  'culture',
] as const;
export type Category = (typeof categories)[number];
export type UserRole = 'student' | 'organizer' | 'administrator';
export type EventStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
export type PublicationStatus = 'draft' | 'published' | 'archived';
export type MatchStatus = 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';

export interface College {
  id: string;
  slug: CollegeSlug;
  nameEn: string;
  nameZh: string;
  isDemo: boolean;
}
export interface Season {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  isDemo: boolean;
}
/** A demo-safe sport reference. Official sport lists require authorized data. */
export interface Sport {
  id: string;
  slug: string;
  nameEn: string;
  nameZh: string;
  isDemo: boolean;
}
/** A competition edition within a season, not an individual fixture. */
export interface Competition {
  id: string;
  seasonId: string;
  sportIds: string[];
  titleEn: string;
  titleZh: string;
  status: PublicationStatus;
  startsAt: string | null;
  endsAt: string | null;
  isDemo: boolean;
}
export interface Match {
  id: string;
  competitionId: string;
  sportId: string;
  homeCollegeSlug: CollegeSlug | null;
  awayCollegeSlug: CollegeSlug | null;
  status: MatchStatus;
  scheduledAt: string | null;
  venueEn: string | null;
  venueZh: string | null;
  updatedAt: string;
  isDemo: boolean;
}
/** Legacy demo shape. New result callers use the DTOs in matchResults.ts. */
export interface LegacyMatchResult {
  id: string;
  matchId: string;
  homeScore: number | null;
  awayScore: number | null;
  status: PublicationStatus;
  publishedAt: string | null;
  updatedAt: string;
  isDemo: boolean;
}
/** A standings snapshot derived from published championship point awards. */
export interface Standing {
  seasonId: string;
  competitionId: string | null;
  collegeSlug: CollegeSlug;
  rank: number | null;
  points: number | null;
  updatedAt: string;
  isDemo: boolean;
}
export interface Announcement {
  id: string;
  collegeSlug: CollegeSlug | null;
  audience: 'college' | 'university';
  titleEn: string;
  titleZh: string;
  bodyEn: string;
  bodyZh: string;
  status: PublicationStatus;
  publishedAt: string | null;
  isDemo: boolean;
}
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collegeSlug: CollegeSlug;
  isDemo: boolean;
}
export interface UserProfile {
  id: string;
  displayName: string;
  role: UserRole;
  collegeId: string | null;
  affiliationVerifiedAt: string | null;
  requestedCollegeId: string | null;
  affiliationRequestedAt: string | null;
  updatedAt: string;
  version: number;
}
export interface Event {
  id: string;
  titleEn: string;
  titleZh: string;
  descriptionEn: string;
  descriptionZh: string;
  category: Category;
  organizerId: string;
  hostCollegeSlug: CollegeSlug;
  status: EventStatus;
  startsAt: string;
  registrationDeadline: string;
  locationEn: string;
  locationZh: string;
  capacity: number;
  registrationType: 'individual' | 'team' | 'both';
  isDemo: boolean;
}
export interface Registration {
  id: string;
  eventId: string;
  userId: string;
  status: 'registered' | 'waitlisted' | 'cancelled';
  createdAt: string;
}
export interface Attendance {
  id: string;
  registrationId: string;
  verifiedBy: string;
  verifiedAt: string;
}
export interface Result {
  id: string;
  eventId: string;
  registrationId: string;
  placement: number | null;
  status: 'pending' | 'approved' | 'rejected';
}
export interface PointTransaction {
  id: string;
  userId: string;
  collegeSlug: CollegeSlug;
  eventId: string | null;
  points: number;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
  isCorrection: boolean;
}
export interface Ranking {
  college: College;
  achievementScore: number | null;
  participationScore: number | null;
  championshipScore: number | null;
  rank: number | null;
  isDemo: boolean;
}
export interface StudentStats {
  totalPoints: number;
  eventsAttended: number;
  volunteerHours: number;
  categoryCounts: Partial<Record<Category, number>>;
}
