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
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collegeSlug: CollegeSlug;
  isDemo: boolean;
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
