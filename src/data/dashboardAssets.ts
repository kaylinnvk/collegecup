import type { CollegeSlug } from '@/types/domain';
import { collegeMetadata } from './collegeMetadata';

/** Local dashboard media; event associations stay empty pending provenance metadata. */
const collegeCrests = Object.fromEntries(
  Object.entries(collegeMetadata).map(([slug, metadata]) => [slug, metadata.crestSrc]),
) as Record<CollegeSlug, string>;
const collegeBuildings = Object.fromEntries(
  Object.entries(collegeMetadata).map(([slug, metadata]) => [slug, metadata.buildingSrc]),
) as Record<CollegeSlug, string>;
const sportMedia: Record<string, { photo: string; court: string }> = {
  basketball: {
    photo: '/images/photography/basketball/lanqiu3.jpg',
    court: '/assets/svg-assets/basketball-court.svg',
  },
  football: {
    photo:
      '/images/photography/soccer/5.-第二屆中大與中大（深圳）校際學生友誼賽成功舉辦-2-scaled-1.jpg',
    court: '/assets/svg-assets/football-pitch.svg',
  },
  volleyball: {
    photo: '/images/photography/volleyball/images.jpg',
    court: '/assets/svg-assets/volleyball-court.svg',
  },
  badminton: {
    photo: '/images/photography/badminton/羽毛球2_0.jpg',
    court: '/assets/svg-assets/badminton-court.svg',
  },
  running: {
    photo: '/images/photography/illumi-run.jpg',
    court: '/assets/svg-assets/running-track.svg',
  },
};
const competitionPhotos: Record<string, string> = {
  'demo-competition-sports-festival': '/images/photography/basketball/basketball.jpg',
};
export const dashboardDecorations = {
  diagonalBold: '/assets/svg-assets/diagonal-stripes-bold.svg',
  diagonalSubtle: '/assets/svg-assets/diagonal-stripes-subtle.svg',
  rank: '/assets/svg-assets/card-rank-bg.svg',
  laurelLeft: '/assets/svg-assets/laurel-left.svg',
  laurelRight: '/assets/svg-assets/laurel-right.svg',
  spotlight: '/assets/svg-assets/spotlight-glow.svg',
  broadcastRings: '/assets/svg-assets/broadcast-rings.svg',
  dragon: '/images/logo/dragon-contour.svg',
  phoenix: '/images/logo/phoenix-contour.svg',
} as const;
export const dashboardEventMedia: Record<string, never> = {};
export const collegeCrestSrc = (slug: CollegeSlug) => collegeCrests[slug];
export const collegeBuildingSrc = (slug: CollegeSlug) => collegeBuildings[slug];
export function sportMediaFor(sport?: string) {
  const normalized = sport?.toLowerCase() ?? '';
  if (normalized.includes('soccer')) return sportMedia.football;
  if (normalized.includes('track') || normalized.includes('run')) return sportMedia.running;
  return Object.entries(sportMedia).find(([key]) => normalized.includes(key))?.[1];
}
export function competitionPhotoFor(competitionId: string, sport?: string) {
  return competitionPhotos[competitionId] ?? sportMediaFor(sport)?.photo;
}
