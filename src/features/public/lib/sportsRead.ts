import { COLLEGES } from '@/constants/product';
import { collegeCrestSrc } from '@/data/dashboardAssets';
import type { CompetitionEdition, Fixture } from '@/data/contracts/sports';
import type { PublicMatchResult } from '@/types/matchResults';

export type Names = { en: string; zh: string };
export type Phase = 'ongoing' | 'upcoming' | 'past';
export type FixtureGroup = 'live' | 'upcoming' | 'awaiting' | 'completed' | 'other';
export type Slot = CompetitionEdition['sportSlots'][number];

/** Prefix-matches the key the admin portal invalidates after publishing, so views refresh. */
export const publicKeys = {
  all: ['sports-content', 'public'] as const,
  competitions: ['sports-content', 'public', 'competitions'] as const,
  competition: (id: string) => ['sports-content', 'public', 'competition', id] as const,
  fixtures: (scope: string) => ['sports-content', 'public', 'fixtures', scope] as const,
  match: (id: string) => ['sports-content', 'public', 'match', id] as const,
};

const MAX_PAGES = 10;

/** Follows cursors until the list ends. The page cap keeps a faulty cursor from looping. */
export async function collectPages<T, C = string>(
  fetchPage: (cursor?: C) => Promise<{ items: T[]; nextCursor?: C | null }>,
  maxPages = MAX_PAGES,
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: C | undefined;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchPage(cursor);
    rows.push(...result.items);
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return rows;
}

export function competitionPhase(
  competition: Pick<CompetitionEdition, 'startsAt' | 'endsAt'>,
  now = Date.now(),
): Phase | null {
  const start = competition.startsAt ? Date.parse(competition.startsAt) : null;
  const end = competition.endsAt ? Date.parse(competition.endsAt) : null;
  if (start === null && end === null) return null;
  if (end !== null && now > end) return 'past';
  if (start !== null && now < start) return 'upcoming';
  return 'ongoing';
}

const phaseRank: Record<Phase, number> = { ongoing: 0, upcoming: 1, past: 2 };

/** Ongoing first, then soonest upcoming, then most recently finished; undated last. */
export function sortCompetitions(rows: CompetitionEdition[], now = Date.now()) {
  const timeOf = (row: CompetitionEdition) => Date.parse(row.startsAt ?? row.endsAt ?? '') || 0;
  return [...rows].sort((a, b) => {
    const phaseA = competitionPhase(a, now);
    const phaseB = competitionPhase(b, now);
    const rankA = phaseA ? phaseRank[phaseA] : 3;
    const rankB = phaseB ? phaseRank[phaseB] : 3;
    if (rankA !== rankB) return rankA - rankB;
    const direction = phaseA === 'past' ? -1 : 1;
    return (timeOf(a) - timeOf(b)) * direction || a.id.localeCompare(b.id);
  });
}

/** Soonest first; fixtures without a confirmed time sort last. */
export function sortFixturesByTime(rows: Fixture[]) {
  const timeOf = (row: Fixture) => (row.scheduledAt ? Date.parse(row.scheduledAt) : null);
  return [...rows].sort((a, b) => {
    const timeA = timeOf(a);
    const timeB = timeOf(b);
    if (timeA === null && timeB === null) return a.id.localeCompare(b.id);
    if (timeA === null) return 1;
    if (timeB === null) return -1;
    return timeA - timeB || a.id.localeCompare(b.id);
  });
}

/** A scheduled fixture whose start time has passed but has no recorded outcome yet. */
export function isAwaitingResult(
  fixture: Pick<Fixture, 'status' | 'scheduledAt'>,
  now = Date.now(),
) {
  return (
    fixture.status === 'scheduled' &&
    fixture.scheduledAt !== null &&
    Date.parse(fixture.scheduledAt) < now
  );
}

export function fixtureGroup(
  status: Fixture['status'],
  scheduledAt: string | null = null,
  now = Date.now(),
): FixtureGroup {
  if (status === 'live') return 'live';
  if (status === 'scheduled') {
    return isAwaitingResult({ status, scheduledAt }, now) ? 'awaiting' : 'upcoming';
  }
  if (status === 'completed') return 'completed';
  return 'other';
}

const groupOrder: FixtureGroup[] = ['live', 'upcoming', 'awaiting', 'completed', 'other'];

/** Buckets fixtures in display order; completed reads newest first, the rest soonest first. */
export function groupFixtures(rows: Fixture[], now = Date.now()) {
  return groupOrder
    .map((group) => {
      const inGroup = rows.filter(
        (row) => fixtureGroup(row.status, row.scheduledAt, now) === group,
      );
      const newestFirst = group === 'completed' || group === 'awaiting';
      return { group, rows: newestFirst ? [...inGroup].reverse() : inGroup };
    })
    .filter((entry) => entry.rows.length > 0);
}

export function sportSlotOf(fixture: Fixture, competition: CompetitionEdition | undefined) {
  return competition?.sportSlots.find((slot) => slot.id === fixture.competitionSportId);
}

/**
 * Sport name plus division. When one sport has several unnamed divisions the key is the only
 * thing telling them apart, so it is shown (humanised) in that case alone.
 */
export function slotLabel(slot: Slot, slots: Slot[], label: (names: Names) => string) {
  const sport = label(slot.sport.name);
  if (slot.divisionName) return `${sport} · ${label(slot.divisionName)}`;
  const siblings = slots.filter((other) => other.sport.id === slot.sport.id);
  if (siblings.length < 2) return sport;
  const key = slot.divisionKey.replaceAll('-', ' ');
  return `${sport} · ${key.charAt(0).toUpperCase()}${key.slice(1)}`;
}

/** "3 – 1", or undefined while no result has been published. */
export function scoreText(
  result: Pick<PublicMatchResult, 'homeScore' | 'awayScore'> | null | undefined,
) {
  return result ? `${result.homeScore} – ${result.awayScore}` : undefined;
}

export function crestFor(slug: string) {
  const college = COLLEGES.find((item) => item.slug === slug);
  return college ? collegeCrestSrc(college.slug) : undefined;
}

/** The known college slug for a catalog college, if it is one of the eight. */
export function collegeSlugOf(slug: string) {
  return COLLEGES.find((item) => item.slug === slug)?.slug;
}
