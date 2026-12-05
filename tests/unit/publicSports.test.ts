import type { CompetitionEdition, Fixture } from '@/data/contracts/sports';
import { highlights, highlightSports } from '@/features/public/data/highlights';
import {
  collectPages,
  competitionPhase,
  fixtureGroup,
  groupFixtures,
  scoreText,
  slotLabel,
  sortCompetitions,
  sortFixturesByTime,
} from '@/features/public/lib/sportsRead';

// Only the file names matter here; the modules are never imported.
const onDisk = new Set(
  Object.keys(import.meta.glob('../../public/images/highlights/*.webp')).map(
    (path) => `/images/highlights/${path.split('/').pop()}`,
  ),
);

const NOW = Date.parse('2026-12-04T12:00:00+08:00');
const label = (names: { en: string; zh: string }) => names.en;

function competition(
  id: string,
  startsAt: string | null,
  endsAt: string | null,
): CompetitionEdition {
  return { id, startsAt, endsAt, sportSlots: [] } as unknown as CompetitionEdition;
}
function fixture(id: string, scheduledAt: string | null, status = 'scheduled'): Fixture {
  return { id, scheduledAt, status } as unknown as Fixture;
}
function slot(id: string, sportId: string, divisionKey: string, divisionName: string | null) {
  return {
    id,
    sport: { id: sportId, name: { en: sportId === 'b' ? 'Badminton' : 'Football', zh: '' } },
    divisionKey,
    divisionName: divisionName ? { en: divisionName, zh: '' } : null,
  } as unknown as CompetitionEdition['sportSlots'][number];
}

describe('collectPages', () => {
  it('follows cursors until the list ends', async () => {
    const pages = [
      { items: [1, 2], nextCursor: '2' },
      { items: [3], nextCursor: null },
    ];
    const fetchPage = vi.fn((cursor?: string) => Promise.resolve(pages[cursor ? 1 : 0]!));
    await expect(collectPages(fetchPage)).resolves.toEqual([1, 2, 3]);
    expect(fetchPage).toHaveBeenNthCalledWith(2, '2');
  });

  it('stops at the page cap when a cursor never ends', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: [1], nextCursor: 'again' }));
    await expect(collectPages(fetchPage, 3)).resolves.toEqual([1, 1, 1]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });
});

describe('competition ordering', () => {
  const past = competition('past', '2026-11-01T09:00:00+08:00', '2026-11-05T18:00:00+08:00');
  const older = competition('older', '2026-10-01T09:00:00+08:00', '2026-10-05T18:00:00+08:00');
  const soon = competition('soon', '2026-12-10T09:00:00+08:00', '2026-12-12T18:00:00+08:00');
  const later = competition('later', '2027-01-10T09:00:00+08:00', '2027-01-12T18:00:00+08:00');
  const now = competition('now', '2026-12-01T09:00:00+08:00', '2026-12-07T18:00:00+08:00');
  const undated = competition('undated', null, null);

  it('classifies competitions by their dates', () => {
    expect(competitionPhase(past, NOW)).toBe('past');
    expect(competitionPhase(soon, NOW)).toBe('upcoming');
    expect(competitionPhase(now, NOW)).toBe('ongoing');
    expect(competitionPhase(undated, NOW)).toBeNull();
    const openEnded = competition('open-ended', '2026-12-01T00:00:00+08:00', null);
    expect(competitionPhase(openEnded, NOW)).toBe('ongoing');
  });

  it('puts ongoing first, soonest upcoming next, latest past after, undated last', () => {
    const order = sortCompetitions([undated, older, later, past, now, soon], NOW).map((c) => c.id);
    expect(order).toEqual(['now', 'soon', 'later', 'past', 'older', 'undated']);
  });
});

describe('fixture ordering and grouping', () => {
  it('sorts by time, keeping unscheduled fixtures last without NaN comparisons', () => {
    const rows = [
      fixture('c', null),
      fixture('b', '2026-12-02T10:00:00+08:00'),
      fixture('a', '2026-12-01T10:00:00+08:00'),
      fixture('d', null),
    ];
    expect(sortFixturesByTime(rows).map((row) => row.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('maps statuses to display groups', () => {
    expect(fixtureGroup('live')).toBe('live');
    expect(fixtureGroup('scheduled')).toBe('upcoming');
    expect(fixtureGroup('completed')).toBe('completed');
    expect(fixtureGroup('postponed')).toBe('other');
    expect(fixtureGroup('cancelled')).toBe('other');
  });

  it('treats a scheduled fixture whose start has passed as awaiting a result', () => {
    const now = Date.parse('2026-12-04T12:00:00+08:00');
    expect(fixtureGroup('scheduled', '2026-12-04T10:00:00+08:00', now)).toBe('awaiting');
    expect(fixtureGroup('scheduled', '2026-12-04T14:00:00+08:00', now)).toBe('upcoming');
    expect(fixtureGroup('scheduled', null, now)).toBe('upcoming');
    expect(fixtureGroup('completed', '2026-12-04T10:00:00+08:00', now)).toBe('completed');
  });

  it('orders groups live, upcoming, completed, other and shows completed newest first', () => {
    const rows = sortFixturesByTime([
      fixture('done-1', '2026-12-01T10:00:00+08:00', 'completed'),
      fixture('done-2', '2026-12-02T10:00:00+08:00', 'completed'),
      fixture('next', '2026-12-09T10:00:00+08:00', 'scheduled'),
      fixture('now', '2026-12-04T10:00:00+08:00', 'live'),
      fixture('off', '2026-12-05T10:00:00+08:00', 'cancelled'),
    ]);
    const groups = groupFixtures(rows, Date.parse('2026-12-04T12:00:00+08:00'));
    expect(groups.map((entry) => entry.group)).toEqual(['live', 'upcoming', 'completed', 'other']);
    expect(groups[2]?.rows.map((row) => row.id)).toEqual(['done-2', 'done-1']);
  });

  it('omits empty groups', () => {
    expect(groupFixtures([])).toEqual([]);
  });
});

describe('slotLabel', () => {
  it('shows only the sport when it is unambiguous', () => {
    const only = slot('1', 'b', 'open', null);
    expect(slotLabel(only, [only], label)).toBe('Badminton');
  });

  it('adds the division name when there is one', () => {
    const named = slot('1', 'b', 'mens', 'Men’s singles');
    expect(slotLabel(named, [named], label)).toBe('Badminton · Men’s singles');
  });

  it('humanises the key only when unnamed divisions of one sport collide', () => {
    const first = slot('1', 'b', 'mixed-doubles', null);
    const second = slot('2', 'b', 'open', null);
    const other = slot('3', 'f', 'open', null);
    const all = [first, second, other];
    expect(slotLabel(first, all, label)).toBe('Badminton · Mixed doubles');
    expect(slotLabel(second, all, label)).toBe('Badminton · Open');
    expect(slotLabel(other, all, label)).toBe('Football');
  });
});

describe('highlight catalog', () => {
  it('lists every photo with local, existing WebP derivatives and dimensions', () => {
    expect(highlights.length).toBeGreaterThanOrEqual(12);
    for (const item of highlights) {
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      for (const src of [item.src, item.largeSrc]) {
        expect(src.startsWith('/images/highlights/')).toBe(true);
        expect(onDisk.has(src), `${src} is missing`).toBe(true);
      }
      expect(item.srcSet.split(',').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('has unique ids and a sport filter derived from the catalog', () => {
    expect(new Set(highlights.map((item) => item.id)).size).toBe(highlights.length);
    expect(highlightSports.length).toBeGreaterThan(1);
  });
});

describe('scoreText', () => {
  it('formats a published result and stays empty without one', () => {
    expect(scoreText({ homeScore: 3, awayScore: 0 })).toBe('3 – 0');
    expect(scoreText(null)).toBeUndefined();
    expect(scoreText(undefined)).toBeUndefined();
  });
});
