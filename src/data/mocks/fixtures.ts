import {
  categories,
  type Attendance,
  type Event,
  type PointTransaction,
  type Ranking,
  type Registration,
  type Result,
  type User,
  type UserRole,
} from '@/types/domain';
import { COLLEGES } from '@/constants/product';

export const demoUsers: Record<UserRole, User> = {
  student: {
    id: 'demo-student',
    name: 'Demo Student',
    email: 'student@example.invalid',
    role: 'student',
    collegeSlug: 'shaw',
    isDemo: true,
  },
  organizer: {
    id: 'demo-organizer',
    name: 'Demo Organizer',
    email: 'organizer@example.invalid',
    role: 'organizer',
    collegeSlug: 'muse',
    isDemo: true,
  },
  administrator: {
    id: 'demo-admin',
    name: 'Demo Administrator',
    email: 'admin@example.invalid',
    role: 'administrator',
    collegeSlug: 'diligentia',
    isDemo: true,
  },
};
const starts = new Date('2026-11-15T09:00:00+08:00');
export const demoEvents: Event[] = Array.from({ length: 18 }, (_, index) => {
  const college = COLLEGES[index % COLLEGES.length]!;
  const category = categories[index % categories.length]!;
  const start = new Date(starts);
  start.setDate(starts.getDate() + index * 2);
  const deadline = new Date(start);
  deadline.setDate(start.getDate() - 3);
  return {
    id: `demo-event-${index + 1}`,
    titleEn: `Demo ${category} challenge ${index + 1}`,
    titleZh: `模拟${category}活动 ${index + 1}`,
    descriptionEn: 'Simulated event for development and testing.',
    descriptionZh: '用于开发和测试的模拟活动。',
    category,
    organizerId: 'demo-organizer',
    hostCollegeSlug: college.slug,
    status: index < 14 ? 'approved' : 'pending',
    startsAt: start.toISOString(),
    registrationDeadline: deadline.toISOString(),
    locationEn: `Demo Venue ${index + 1}`,
    locationZh: `模拟场地 ${index + 1}`,
    capacity: 30 + index * 5,
    registrationType: index % 3 === 0 ? 'team' : 'individual',
    isDemo: true,
  };
});
export const demoRankings: Ranking[] = COLLEGES.map((college, index) => {
  const achievementScore = 90 - index * 6;
  const participationScore = 82 - index * 4;
  return {
    college,
    achievementScore,
    participationScore,
    championshipScore: Math.round((achievementScore * 0.6 + participationScore * 0.4) * 10) / 10,
    rank: index + 1,
    isDemo: true,
  };
});
export const demoRegistrations: Registration[] = [
  {
    id: 'demo-registration-1',
    eventId: 'demo-event-1',
    userId: 'demo-student',
    status: 'registered',
    createdAt: '2026-11-10T10:00:00+08:00',
  },
  {
    id: 'demo-registration-2',
    eventId: 'demo-event-3',
    userId: 'demo-student',
    status: 'registered',
    createdAt: '2026-11-12T10:00:00+08:00',
  },
];
export const demoAttendance: Attendance[] = [
  {
    id: 'demo-attendance-1',
    registrationId: 'demo-registration-1',
    verifiedBy: 'demo-organizer',
    verifiedAt: '2026-11-16T09:00:00+08:00',
  },
];
export const demoResults: Result[] = [
  {
    id: 'demo-result-1',
    eventId: 'demo-event-3',
    registrationId: 'demo-registration-2',
    placement: 3,
    status: 'approved',
  },
];
export const demoTransactions: PointTransaction[] = [
  {
    id: 'tx-1',
    userId: 'demo-student',
    collegeSlug: 'shaw',
    eventId: 'demo-event-1',
    points: 10,
    reason: 'attend',
    idempotencyKey: 'demo-attendance-1',
    createdAt: '2026-11-16T10:00:00+08:00',
    isCorrection: false,
  },
  {
    id: 'tx-2',
    userId: 'demo-student',
    collegeSlug: 'shaw',
    eventId: 'demo-event-3',
    points: 50,
    reason: 'third',
    idempotencyKey: 'demo-result-3',
    createdAt: '2026-11-20T10:00:00+08:00',
    isCorrection: false,
  },
];
