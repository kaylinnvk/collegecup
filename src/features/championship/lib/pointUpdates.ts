import { isMockContentMode } from '@/data/adapters';
import type { CollegeSlug, Ranking } from '@/types/domain';

export type PointUpdateReason =
  | 'basketballWin'
  | 'footballWin'
  | 'badmintonPodium'
  | 'swimmingPodium'
  | 'participation'
  | 'volunteer'
  | 'correction';

/** One championship-points award or compensating correction for a college. */
export type PointUpdate = {
  id: string;
  collegeSlug: CollegeSlug;
  /** Signed; corrections are negative. */
  points: number;
  awardedAt: string;
  reason: PointUpdateReason;
};

/** A point update as seen by one college, with the table before and after it. */
export type CollegePointFeedItem = {
  update: PointUpdate;
  /** `own`: the college's points changed; `overtaken`: another college moved above it. */
  kind: 'own' | 'overtaken';
  pointsBefore: number;
  pointsAfter: number;
  rankBefore: number;
  rankAfter: number;
  /** Colleges this update moved the college above (own updates only). */
  passed: CollegeSlug[];
};

export type CollegePointFeed = {
  items: CollegePointFeedItem[];
  /** Totals and rank before the first update in the feed. */
  start: { points: number; rank: number; at: string } | null;
};

/**
 * Invented demo awards, shown only in mock builds. Replayed backwards from the current table,
 * so the final totals always match the standings shown elsewhere.
 */
const demoPointUpdates: PointUpdate[] = [
  ['2026-11-02T18:00:00+08:00', 'shaw', 1.5, 'participation'],
  ['2026-11-04T21:00:00+08:00', 'diligentia', 5, 'footballWin'],
  ['2026-11-06T21:30:00+08:00', 'shaw', 2.5, 'basketballWin'],
  ['2026-11-08T17:00:00+08:00', 'muse', 1, 'participation'],
  ['2026-11-10T12:00:00+08:00', 'harmonia', 2, 'volunteer'],
  ['2026-11-12T21:00:00+08:00', 'shaw', 4, 'footballWin'],
  ['2026-11-15T21:30:00+08:00', 'diligentia', 3, 'basketballWin'],
  ['2026-11-16T16:00:00+08:00', 'ling', 3, 'swimmingPodium'],
  ['2026-11-18T10:00:00+08:00', 'shaw', -1.5, 'correction'],
  ['2026-11-20T18:00:00+08:00', 'muse', 3, 'badmintonPodium'],
  ['2026-11-24T18:30:00+08:00', 'shaw', 6, 'badmintonPodium'],
  ['2026-11-28T12:00:00+08:00', 'diligentia', 3, 'volunteer'],
  ['2026-12-01T12:00:00+08:00', 'shaw', 3, 'volunteer'],
].map(([awardedAt, collegeSlug, points, reason], index) => ({
  id: `demo-point-update-${index + 1}`,
  awardedAt: awardedAt as string,
  collegeSlug: collegeSlug as CollegeSlug,
  points: points as number,
  reason: reason as PointUpdateReason,
}));

const round = (value: number) => Math.round(value * 10) / 10;

/** Competition ranking: tied colleges share a rank. */
function rankOf(totals: Map<CollegeSlug, number>, slug: CollegeSlug) {
  const own = totals.get(slug) ?? 0;
  let rank = 1;
  for (const value of totals.values()) if (value > own) rank += 1;
  return rank;
}

/**
 * Replays point updates against the current table and returns, newest first, every update that
 * changed the college's points or moved another college above it.
 */
export function replayCollegePointFeed(
  rankings: Ranking[],
  updates: PointUpdate[],
  collegeSlug: CollegeSlug,
): CollegePointFeed {
  const totals = new Map(
    rankings.map((ranking) => [ranking.college.slug, ranking.championshipScore ?? 0]),
  );
  if (!totals.has(collegeSlug)) return { items: [], start: null };
  const ordered = updates
    .filter((update) => totals.has(update.collegeSlug))
    .sort((a, b) => a.awardedAt.localeCompare(b.awardedAt));
  for (const update of ordered)
    totals.set(update.collegeSlug, round(totals.get(update.collegeSlug)! - update.points));

  const items: CollegePointFeedItem[] = [];
  let start: CollegePointFeed['start'] = null;
  for (const update of ordered) {
    const pointsBefore = totals.get(collegeSlug)!;
    const rankBefore = rankOf(totals, collegeSlug);
    const above = new Set([...totals.keys()].filter((slug) => totals.get(slug)! > pointsBefore));
    totals.set(update.collegeSlug, round(totals.get(update.collegeSlug)! + update.points));
    const pointsAfter = totals.get(collegeSlug)!;
    const rankAfter = rankOf(totals, collegeSlug);
    const isOwn = update.collegeSlug === collegeSlug;
    if (!isOwn && rankAfter <= rankBefore) continue;
    start ??= { points: pointsBefore, rank: rankBefore, at: update.awardedAt };
    items.push({
      update,
      kind: isOwn ? 'own' : 'overtaken',
      pointsBefore,
      pointsAfter,
      rankBefore,
      rankAfter,
      passed: isOwn ? [...above].filter((slug) => totals.get(slug)! < pointsAfter) : [],
    });
  }
  return { items: items.reverse(), start };
}

/** The signed-in college's points and ranking history. Demo data exists only in mock builds. */
export function collegePointFeed(rankings: Ranking[], collegeSlug: CollegeSlug): CollegePointFeed {
  return replayCollegePointFeed(rankings, isMockContentMode ? demoPointUpdates : [], collegeSlug);
}
