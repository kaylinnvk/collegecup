import { mockSports } from '@/data/adapters/mock';
import {
  demoAnnouncements,
  demoAttendance,
  demoCompetitions,
  demoEvents,
  demoMatchResults,
  demoMatches,
  demoRankings,
  demoRegistrations,
  demoResults,
  demoSports,
  demoStandings,
  demoUsers,
} from '@/data/mocks/fixtures';
describe('deterministic mock foundation', () => {
  it('contains all required representative data', () => {
    expect(demoEvents).toHaveLength(18);
    expect(demoRankings).toHaveLength(8);
    expect(Object.keys(demoUsers)).toEqual(['student', 'organizer', 'administrator']);
    expect(demoRegistrations.length).toBeGreaterThan(0);
    expect(demoAttendance.length).toBeGreaterThan(0);
    expect(demoResults.length).toBeGreaterThan(0);
    expect(demoSports.length).toBeGreaterThan(0);
    expect(demoCompetitions.length).toBeGreaterThan(0);
    expect(demoMatches.length).toBeGreaterThan(0);
    expect(demoMatchResults.length).toBeGreaterThan(0);
    expect(demoStandings).toHaveLength(8);
    expect(demoAnnouncements.length).toBeGreaterThan(0);
  });
  it('labels every public fixture as demo data', () => {
    expect(demoEvents.every((event) => event.isDemo)).toBe(true);
    expect(demoRankings.every((ranking) => ranking.isDemo)).toBe(true);
    expect(demoSports.every((sport) => sport.isDemo)).toBe(true);
    expect(demoCompetitions.every((competition) => competition.isDemo)).toBe(true);
    expect(demoMatches.every((match) => match.isDemo)).toBe(true);
    expect(demoMatchResults.every((result) => result.isDemo)).toBe(true);
    expect(demoStandings.every((standing) => standing.isDemo)).toBe(true);
    expect(demoAnnouncements.every((announcement) => announcement.isDemo)).toBe(true);
  });
  it('keeps sports references internally consistent', async () => {
    const [competition] = await mockSports.listCompetitions();
    const matches = await mockSports.listMatches(competition!.id);
    const result = await mockSports.getMatchResult(matches[0]!.id);
    expect(competition!.sportIds).toContain(matches[0]!.sportId);
    expect(result?.matchId).toBe(matches[0]!.id);
  });
});
