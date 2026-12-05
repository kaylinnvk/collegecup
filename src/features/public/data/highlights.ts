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
  sport: HighlightSport;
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

type MediaEntry = {
  width: number;
  height: number;
  variants: { width: number; bytes: number }[];
};

/**
 * Photographs come from the repository's local archive. Descriptions (see `photos.*` copy)
 * state only what is visible; no event, date or college is asserted until provenance is
 * recorded here. Order matters: the first six feed the landing-page preview.
 */
const catalog: { id: string; sport: HighlightSport; credit?: string }[] = [
  { id: 'basketball-contest', sport: 'basketball' },
  { id: 'color-run-crowd', sport: 'run' },
  { id: 'soccer-duel', sport: 'soccer' },
  { id: 'swimming-stroke', sport: 'swimming' },
  { id: 'badminton-rally', sport: 'badminton' },
  { id: 'illumi-run', sport: 'run' },
  { id: 'tennis-handshake', sport: 'tennis' },
  { id: 'soccer-team', sport: 'soccer' },
  { id: 'table-tennis-focus', sport: 'tableTennis' },
  { id: 'billiards-shot', sport: 'billiards' },
  { id: 'basketball-jump', sport: 'basketball' },
  { id: 'color-run-pool', sport: 'run' },
  { id: 'soccer-pitch', sport: 'soccer' },
  { id: 'basketball-court', sport: 'basketball' },
];

const mediaById: Record<string, MediaEntry | undefined> = media;

export const highlights: Highlight[] = catalog.flatMap(({ id, sport, credit }) => {
  const entry = mediaById[id];
  const variants = entry ? [...entry.variants].sort((a, b) => a.width - b.width) : [];
  const first = variants[0];
  const last = variants.at(-1);
  if (!entry || !first || !last) return [];
  const url = (width: number) => `/images/highlights/${id}-${width}.webp`;
  return [
    {
      id,
      sport,
      width: entry.width,
      height: entry.height,
      src: url(first.width),
      largeSrc: url(last.width),
      srcSet: variants.map((variant) => `${url(variant.width)} ${variant.width}w`).join(', '),
      credit,
    },
  ];
});

export const highlightSports: HighlightSport[] = [...new Set(highlights.map((item) => item.sport))];
