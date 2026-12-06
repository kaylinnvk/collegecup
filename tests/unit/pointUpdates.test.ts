import { COLLEGES } from '@/constants/product';
import {
  collegePointFeed,
  replayCollegePointFeed,
  type PointUpdate,
} from '@/features/championship';
import { demoRankings } from '@/data/mocks/fixtures';
import type { CollegeSlug, Ranking } from '@/types/domain';

function table(scores: Partial<Record<CollegeSlug, number>>): Ranking[] {
  return Object.entries(scores).map(([slug, score]) => ({
    college: COLLEGES.find((college) => college.slug === slug)!,
    achievementScore: null,
    participationScore: null,
    championshipScore: score,
    rank: null,
    isDemo: true,
  }));
}

const update = (
  id: string,
  collegeSlug: CollegeSlug,
  points: number,
  day: number,
): PointUpdate => ({
  id,
  collegeSlug,
  points,
  awardedAt: `2026-11-${String(day).padStart(2, '0')}T12:00:00+08:00`,
  reason: 'volunteer',
});

describe('replayCollegePointFeed', () => {
  it('replays backwards from the current table and lists changes newest first', () => {
    // Ends at shaw 12, muse 11; so shaw started at 7 and muse at 10.
    const feed = replayCollegePointFeed(
      table({ shaw: 12, muse: 11 }),
      [update('b', 'shaw', 2, 5), update('a', 'shaw', 3, 1)],
      'shaw',
    );
    expect(feed.start).toEqual({ points: 7, rank: 2, at: '2026-11-01T12:00:00+08:00' });
    expect(feed.items.map((item) => item.update.id)).toEqual(['b', 'a']);
    expect(feed.items[1]).toMatchObject({
      kind: 'own',
      pointsBefore: 7,
      pointsAfter: 10,
      rankBefore: 2,
      rankAfter: 2,
      passed: [],
    });
    expect(feed.items[0]).toMatchObject({
      pointsBefore: 10,
      pointsAfter: 12,
      rankBefore: 2,
      rankAfter: 1,
      passed: ['muse'],
    });
  });

  it('includes other colleges only when they move above the college', () => {
    const feed = replayCollegePointFeed(
      table({ shaw: 10, muse: 12, ling: 5 }),
      [update('muse-up', 'muse', 4, 2), update('ling-up', 'ling', 1, 3)],
      'shaw',
    );
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]).toMatchObject({
      kind: 'overtaken',
      rankBefore: 1,
      rankAfter: 2,
      pointsBefore: 10,
      pointsAfter: 10,
    });
  });

  it('applies corrections as negative points and shares rank on ties', () => {
    const feed = replayCollegePointFeed(
      table({ shaw: 9, muse: 9 }),
      [update('fix', 'shaw', -1, 4)],
      'shaw',
    );
    expect(feed.items[0]).toMatchObject({ pointsBefore: 10, pointsAfter: 9, rankBefore: 1 });
    expect(feed.items[0]!.rankAfter).toBe(1);
  });

  it('returns nothing for a college missing from the table', () => {
    expect(replayCollegePointFeed(table({ muse: 3 }), [], 'shaw')).toEqual({
      items: [],
      start: null,
    });
  });

  it('ends the mock history exactly on the current standings', () => {
    for (const ranking of demoRankings) {
      const feed = collegePointFeed(demoRankings, ranking.college.slug);
      const latestOwn = feed.items.find((item) => item.kind === 'own');
      if (latestOwn) expect(latestOwn.pointsAfter).toBe(ranking.championshipScore);
      for (const item of feed.items)
        expect(item.pointsAfter - item.pointsBefore).toBeCloseTo(
          item.kind === 'own' ? item.update.points : 0,
        );
    }
  });
});
