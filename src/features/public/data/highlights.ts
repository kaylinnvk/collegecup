import type { CollegeSlug } from '@/types/domain';
import media from './highlight-media.json';

export type HighlightSport =
  | 'basketball'
  | 'soccer'
  | 'badminton'
  | 'swimming'
  | 'tennis'
  | 'billiards'
  | 'tableTennis'
  | 'run';

export type Highlight = {
  id: string;
  width: number;
  height: number;
  /** Smallest variant, used as the plain `src` fallback. */
  src: string;
  /** Largest variant, used in the enlarged view. */
  largeSrc: string;
  srcSet: string;
  /** Photographer or rights holder. Shown whenever present; unset until rights are recorded. */
  credit?: string;
};

export type HighlightPlacing = {
  place: 'champion' | 'runnerUp' | 'third';
  division?: 'men' | 'women';
  college: CollegeSlug;
};

/** One past event. Title and description copy live under `highlightEvents.<id>` in `public`. */
export type HighlightEvent = {
  id: string;
  sport: HighlightSport;
  /** Final day, `YYYY-MM-DD` in campus time; the list is newest first. */
  date: string;
  photos: Highlight[];
  /**
   * Illustrative placings written for the demo catalog, not recorded results. Shown only in mock
   * builds; replace with verified results before showing them anywhere else.
   */
  placings: HighlightPlacing[];
};

type MediaEntry = {
  width: number;
  height: number;
  variants: { width: number; bytes: number }[];
};

const mediaById: Record<string, MediaEntry | undefined> = media;

function photo(id: string, credit?: string): Highlight[] {
  const entry = mediaById[id];
  const variants = entry ? [...entry.variants].sort((a, b) => a.width - b.width) : [];
  const first = variants[0];
  const last = variants.at(-1);
  if (!entry || !first || !last) return [];
  const url = (width: number) => `/images/highlights/${id}-${width}.webp`;
  return [
    {
      id,
      width: entry.width,
      height: entry.height,
      src: url(first.width),
      largeSrc: url(last.width),
      srcSet: variants.map((variant) => `${url(variant.width)} ${variant.width}w`).join(', '),
      credit,
    },
  ];
}

/**
 * Photographs come from the repository's local archive (`photos.*` copy states only what is
 * visible). Event names, dates, descriptions and placings are demo catalog content.
 */
const catalog: (Omit<HighlightEvent, 'photos'> & { photoIds: string[] })[] = [
  {
    id: 'basketball-league-2026',
    sport: 'basketball',
    date: '2026-11-13',
    photoIds: ['basketball-contest', 'basketball-jump', 'basketball-court'],
    placings: [
      { place: 'champion', division: 'men', college: 'diligentia' },
      { place: 'champion', division: 'women', college: 'harmonia' },
      { place: 'runnerUp', division: 'men', college: 'muse' },
      { place: 'runnerUp', division: 'women', college: 'shaw' },
    ],
  },
  {
    id: 'illumi-run-2026',
    sport: 'run',
    date: '2026-10-17',
    photoIds: ['illumi-run'],
    placings: [
      { place: 'champion', college: 'ling' },
      { place: 'runnerUp', college: 'eighth' },
    ],
  },
  {
    id: 'football-cup-2026',
    sport: 'soccer',
    date: '2026-05-16',
    photoIds: ['soccer-duel', 'soccer-pitch', 'soccer-team'],
    placings: [
      { place: 'champion', college: 'shaw' },
      { place: 'runnerUp', college: 'ling' },
      { place: 'third', college: 'minerva' },
    ],
  },
  {
    id: 'swimming-gala-2026',
    sport: 'swimming',
    date: '2026-04-18',
    photoIds: ['swimming-stroke'],
    placings: [
      { place: 'champion', college: 'muse' },
      { place: 'runnerUp', college: 'harmonia' },
    ],
  },
  {
    id: 'color-run-2026',
    sport: 'run',
    date: '2026-03-21',
    photoIds: ['color-run-crowd', 'color-run-pool'],
    placings: [
      { place: 'champion', college: 'minerva' },
      { place: 'runnerUp', college: 'duan-family' },
    ],
  },
  {
    id: 'badminton-2025',
    sport: 'badminton',
    date: '2025-12-06',
    photoIds: ['badminton-rally'],
    placings: [
      { place: 'champion', college: 'harmonia' },
      { place: 'runnerUp', college: 'diligentia' },
    ],
  },
  {
    id: 'tennis-open-2025',
    sport: 'tennis',
    date: '2025-11-22',
    photoIds: ['tennis-handshake'],
    placings: [
      { place: 'champion', college: 'ling' },
      { place: 'runnerUp', college: 'shaw' },
    ],
  },
  {
    id: 'table-tennis-2025',
    sport: 'tableTennis',
    date: '2025-11-08',
    photoIds: ['table-tennis-focus'],
    placings: [
      { place: 'champion', college: 'diligentia' },
      { place: 'runnerUp', college: 'duan-family' },
    ],
  },
  {
    id: 'billiards-2025',
    sport: 'billiards',
    date: '2025-10-25',
    photoIds: ['billiards-shot'],
    placings: [
      { place: 'champion', college: 'duan-family' },
      { place: 'runnerUp', college: 'eighth' },
    ],
  },
];

/** Newest first; events whose photos are all missing are dropped. */
export const highlightEvents: HighlightEvent[] = catalog
  .map(({ photoIds, ...event }) => ({ ...event, photos: photoIds.flatMap((id) => photo(id)) }))
  .filter((event) => event.photos.length > 0)
  .sort((a, b) => b.date.localeCompare(a.date));

/** Every photo across events, in event order. */
export const highlights: Highlight[] = highlightEvents.flatMap((event) => event.photos);

export const highlightSports: HighlightSport[] = [
  ...new Set(highlightEvents.map((event) => event.sport)),
];
