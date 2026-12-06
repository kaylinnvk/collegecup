import {
  categories,
  type Announcement,
  type Attendance,
  type Competition,
  type Event,
  type Match,
  type LegacyMatchResult,
  type PointTransaction,
  type Ranking,
  type Registration,
  type Result,
  type Sport,
  type Standing,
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
export const demoSports: Sport[] = [
  {
    id: 'demo-sport-basketball',
    slug: 'basketball',
    nameEn: 'Demo basketball',
    nameZh: '模拟篮球',
    isDemo: true,
  },
];
export const demoCompetitions: Competition[] = [
  {
    id: 'demo-competition-sports-festival',
    seasonId: 'demo-season-2026',
    sportIds: ['demo-sport-basketball'],
    titleEn: 'Demo Sports Festival',
    titleZh: '模拟体育节',
    status: 'published',
    startsAt: '2026-12-01T09:00:00+08:00',
    endsAt: '2026-12-07T18:00:00+08:00',
    isDemo: true,
  },
];
export const demoMatches: Match[] = [
  {
    id: 'demo-match-1',
    competitionId: 'demo-competition-sports-festival',
    sportId: 'demo-sport-basketball',
    homeCollegeSlug: 'shaw',
    awayCollegeSlug: 'muse',
    status: 'completed',
    scheduledAt: '2026-12-01T14:00:00+08:00',
    venueEn: 'Demo Sports Hall',
    venueZh: '模拟体育馆',
    updatedAt: '2026-12-01T16:00:00+08:00',
    isDemo: true,
  },
];
export const demoMatchResults: LegacyMatchResult[] = [
  {
    id: 'demo-match-result-1',
    matchId: 'demo-match-1',
    homeScore: 48,
    awayScore: 42,
    status: 'published',
    publishedAt: '2026-12-01T16:00:00+08:00',
    updatedAt: '2026-12-01T16:00:00+08:00',
    isDemo: true,
  },
];
export const demoStandings: Standing[] = COLLEGES.map((college, index) => ({
  seasonId: 'demo-season-2026',
  competitionId: null,
  collegeSlug: college.slug,
  rank: index + 1,
  points: 80 - index * 8,
  updatedAt: '2026-12-01T16:00:00+08:00',
  isDemo: true,
}));
export const demoAnnouncements: Announcement[] = [
  {
    id: 'demo-announcement-1',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'Demo match-day guidance',
    titleZh: '模拟比赛日提示',
    bodyEn: 'Simulated announcement for development and testing.',
    bodyZh: '用于开发和测试的模拟公告。',
    status: 'published',
    publishedAt: '2026-11-28T09:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-2',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'Registration open: Winter Badminton Open',
    titleZh: '报名开启：冬季羽毛球公开赛',
    bodyEn:
      'Singles and doubles brackets are open to every college. Register through your college sports representative by 15 December. Matches run on 20 and 21 December in the University Gymnasium, and every match played earns participation points for your college.',
    bodyZh:
      '单打和双打赛事面向所有书院开放。请在12月15日前通过书院体育代表报名。比赛将于12月20日至21日在大学体育馆进行，每场参赛均可为书院赢得参与分。',
    status: 'published',
    publishedAt: '2026-12-05T10:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-3',
    collegeSlug: 'shaw',
    audience: 'college',
    titleEn: 'Shaw volunteers needed for Lantern Night Run',
    titleZh: '逸夫书院招募灯光夜跑志愿者',
    bodyEn:
      'We need 20 volunteers for water stations and route marshalling on 19 December. Volunteer hours count toward Shaw’s championship points. Sign up at the college office by 12 December.',
    bodyZh:
      '12月19日需要20名志愿者负责补给站和赛道引导。志愿服务时长将计入逸夫书院的书院杯积分。请于12月12日前到书院办公室报名。',
    status: 'published',
    publishedAt: '2026-12-04T15:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-4',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'New event: Lantern Night Run',
    titleZh: '新活动：灯光夜跑',
    bodyEn:
      'A 5 km evening run around campus on 19 December, starting at 19:00. Lanterns and glow sticks are provided at the start. Every finisher earns participation points for their college.',
    bodyZh:
      '12月19日19:00开始，环校园5公里夜跑。起点提供灯笼和荧光棒。每位完赛者均可为所在书院赢得参与分。',
    status: 'published',
    publishedAt: '2026-12-03T12:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-5',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'University Gymnasium closed on 12 December',
    titleZh: '12月12日大学体育馆暂停开放',
    bodyEn:
      'The gymnasium is closed all day for floor maintenance. Basketball league games scheduled that day move to 13 December at the same times.',
    bodyZh: '体育馆因地板维护全天关闭。原定当天的篮球联赛比赛顺延至12月13日，时间不变。',
    status: 'published',
    publishedAt: '2026-12-02T09:30:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-6',
    collegeSlug: 'shaw',
    audience: 'college',
    titleEn: 'Shaw badminton team trials',
    titleZh: '逸夫书院羽毛球队选拔',
    bodyEn:
      'Trials for the Winter Badminton Open take place on 9 December from 18:30 in the University Gymnasium. Bring your own racket; shuttles are provided.',
    bodyZh: '冬季羽毛球公开赛选拔将于12月9日18:30在大学体育馆进行。请自备球拍，现场提供羽毛球。',
    status: 'published',
    publishedAt: '2026-12-01T18:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-7',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'Basketball league: knockout schedule published',
    titleZh: '篮球联赛淘汰赛赛程公布',
    bodyEn:
      'Semi-finals are on 16 December and the finals on 18 December, both in the University Gymnasium. Check Live & Matches for exact times.',
    bodyZh: '半决赛于12月16日、决赛于12月18日在大学体育馆举行。具体时间请查看“直播与比赛”。',
    status: 'published',
    publishedAt: '2026-11-30T11:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-8',
    collegeSlug: null,
    audience: 'university',
    titleEn: 'Call for players: Table Tennis Team Cup',
    titleZh: '招募选手：乒乓球团体杯',
    bodyEn:
      'Each college can enter one team of three to five players. Team lists are due on 10 December, and the cup starts on 14 December.',
    bodyZh: '每个书院可派出一支3至5人的队伍。参赛名单须于12月10日前提交，比赛于12月14日开始。',
    status: 'published',
    publishedAt: '2026-11-26T14:00:00+08:00',
    isDemo: true,
  },
  {
    id: 'demo-announcement-9',
    collegeSlug: 'diligentia',
    audience: 'college',
    titleEn: 'Diligentia football training moved',
    titleZh: '学勤书院足球训练时间调整',
    bodyEn: 'This week’s training moves to Thursday at 18:00 on the main pitch.',
    bodyZh: '本周训练改至周四18:00在主足球场进行。',
    status: 'published',
    publishedAt: '2026-11-25T09:00:00+08:00',
    isDemo: true,
  },
];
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
