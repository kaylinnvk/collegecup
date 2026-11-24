import { calculateChampionshipScore, DEFAULT_PERSONAL_POINTS } from '@/data/contracts';
describe('scoring contract', () => {
  it('weights achievement and participation', () =>
    expect(calculateChampionshipScore({ achievementScore: 80, participationScore: 50 })).toBe(68));
  it('does not invent a score for missing data', () =>
    expect(
      calculateChampionshipScore({ achievementScore: null, participationScore: 50 }),
    ).toBeNull());
  it('rejects components outside 0-100', () =>
    expect(() =>
      calculateChampionshipScore({ achievementScore: 101, participationScore: 50 }),
    ).toThrow(RangeError));
  it('exposes configured personal defaults', () => expect(DEFAULT_PERSONAL_POINTS.first).toBe(100));
});
