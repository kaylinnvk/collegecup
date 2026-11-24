import {
  demoAttendance,
  demoEvents,
  demoRankings,
  demoRegistrations,
  demoResults,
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
  });
  it('labels every public fixture as demo data', () => {
    expect(demoEvents.every((event) => event.isDemo)).toBe(true);
    expect(demoRankings.every((ranking) => ranking.isDemo)).toBe(true);
  });
});
