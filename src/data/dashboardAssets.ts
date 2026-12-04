import type { CollegeSlug } from '@/types/domain';

/** Local dashboard media; event associations stay empty pending provenance metadata. */
const collegeCrests: Record<CollegeSlug, string> = {
  shaw: '/images/colleges/shaw.webp',
  diligentia: '/images/colleges/diligentia.webp',
  muse: '/images/colleges/muse.webp',
  harmonia: '/images/colleges/harmonia.webp',
  ling: '/images/colleges/ling.webp',
  minerva: '/images/colleges/minerva.png',
  'duan-family': '/images/colleges/duan.webp',
  eighth: '/images/colleges/eighth.png',
};
const collegeBuildings: Record<CollegeSlug, string> = {
  shaw: '/images/colleges/buildings/shaw.jpg',
  diligentia: '/images/colleges/buildings/diligentia.jpg',
  muse: '/images/colleges/buildings/muse.png',
  harmonia: '/images/colleges/buildings/harmonia.jpg',
  ling: '/images/colleges/buildings/ling.jpg',
  minerva: '/images/colleges/buildings/minerva.jpg',
  'duan-family': '/images/colleges/buildings/duan.jpg',
  eighth: '/images/colleges/buildings/eighth.png',
};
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
