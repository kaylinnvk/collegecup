import { COLLEGES } from '@/constants/product';
import type { Fixture } from '@/data/contracts/sports';
import type { CollegeSlug } from '@/types/domain';

/** Presentation-only fixtures shared by the Live & Matches and College Profile demo surfaces. */
export const demoCollegeFixturesEnabled = import.meta.env.VITE_LIVE_MATCHES_DEMO !== 'false';

const college = (slug: CollegeSlug) => {
  const value = COLLEGES.find((item) => item.slug === slug)!;
  return {
    id: value.id,
    slug: value.slug,
    name: { en: value.nameEn, zh: value.nameZh },
    isDemo: true,
  };
};

export const demoBroadcastFixture: Fixture = {
  id: 'presentation-demo-ling-shaw-womens-basketball',
  competitionId: 'presentation-demo-broadcast',
  competitionSportId: 'presentation-demo-womens-basketball',
  fixtureKey: 'ling-shaw-womens-basketball',
  homeCollege: college('ling'),
  awayCollege: college('shaw'),
  scheduledAt: null,
  venue: null,
  status: 'live',
  visibility: 'published',
  publishedAt: null,
  isDemo: true,
  updatedAt: '2026-12-06T00:00:00+08:00',
};

const upcoming = (
  id: string,
  home: CollegeSlug,
  away: CollegeSlug,
  scheduledAt: string,
  venue: Fixture['venue'],
): Fixture => ({
  ...demoBroadcastFixture,
  id,
  fixtureKey: id,
  homeCollege: college(home),
  awayCollege: college(away),
  scheduledAt,
  venue,
  status: 'scheduled',
  updatedAt: scheduledAt,
});

const gymnasium = { en: 'University Gymnasium, Basketball Court 02', zh: '大学体育馆篮球场02' };

export const demoUpcomingFixtures = [
  upcoming(
    'presentation-demo-muse-harmonia',
    'muse',
    'harmonia',
    '2026-12-10T18:30:00+08:00',
    gymnasium,
  ),
  upcoming(
    'presentation-demo-minerva-diligentia',
    'minerva',
    'diligentia',
    '2026-12-10T20:00:00+08:00',
    gymnasium,
  ),
  upcoming('presentation-demo-ling-muse', 'ling', 'muse', '2026-12-11T18:30:00+08:00', gymnasium),
  upcoming(
    'presentation-demo-shaw-harmonia',
    'shaw',
    'harmonia',
    '2026-12-11T20:00:00+08:00',
    gymnasium,
  ),
  upcoming(
    'presentation-demo-duan-eighth',
    'duan-family',
    'eighth',
    '2026-12-12T18:30:00+08:00',
    gymnasium,
  ),
  upcoming(
    'presentation-demo-diligentia-duan',
    'diligentia',
    'duan-family',
    '2026-12-12T20:00:00+08:00',
    gymnasium,
  ),
];

export const isDemoBroadcast = (fixture: Fixture) => fixture.id === demoBroadcastFixture.id;
