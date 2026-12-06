import { COLLEGES } from '@/constants/product';
import type { Fixture } from '@/data/contracts/sports';
import type { CollegeSlug } from '@/types/domain';

/** Presentation-only demo; it never enters fixture, result, standing, or scoring repositories. */
export const demoBroadcastEnabled = import.meta.env.VITE_LIVE_MATCHES_DEMO !== 'false';
export const demoBroadcastVideo = '/videos/match-demo.mp4';
export const demoBroadcastPoster = '/videos/match-demo-poster.jpg';
export const demoBroadcastId = 'presentation-demo-ling-shaw-womens-basketball';

const college = (slug: CollegeSlug) => {
  const value = COLLEGES.find((item) => item.slug === slug)!;
  return { id: value.id, slug: value.slug, name: { en: value.nameEn, zh: value.nameZh }, isDemo: true };
};

export const demoBroadcastFixture: Fixture = {
  id: demoBroadcastId,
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
  home: 'ling' | 'shaw' | 'muse' | 'harmonia' | 'minerva' | 'diligentia',
  away: 'ling' | 'shaw' | 'muse' | 'harmonia' | 'minerva' | 'diligentia',
  scheduledAt: string,
): Fixture => ({
  ...demoBroadcastFixture,
  id,
  fixtureKey: id,
  homeCollege: college(home),
  awayCollege: college(away),
  scheduledAt,
  status: 'scheduled',
  updatedAt: scheduledAt,
});

export const demoUpcomingFixtures = [
  upcoming('presentation-demo-muse-harmonia', 'muse', 'harmonia', '2026-12-10T18:30:00+08:00'),
  upcoming('presentation-demo-minerva-diligentia', 'minerva', 'diligentia', '2026-12-10T20:00:00+08:00'),
  upcoming('presentation-demo-ling-muse', 'ling', 'muse', '2026-12-11T18:30:00+08:00'),
  upcoming('presentation-demo-shaw-harmonia', 'shaw', 'harmonia', '2026-12-11T20:00:00+08:00'),
];

export const isDemoBroadcast = (fixture: Fixture) => fixture.id === demoBroadcastId;
