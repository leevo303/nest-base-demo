import { estimateOneRepMax } from './one-rep-max';

describe('estimateOneRepMax (Epley formula)', () => {
  it('matches the Epley formula for a known case', () => {
    // 100 * (1 + 5/30) = 116.666... -> rounded to 2dp
    expect(estimateOneRepMax(100, 5)).toBe(116.67);
  });

  it('at reps = 1, extrapolates slightly above the raw weight', () => {
    // Epley (unlike Brzycki) does not special-case reps=1 to equal the raw
    // weight: 100 * (1 + 1/30) = 103.33, not 100.
    expect(estimateOneRepMax(100, 1)).toBe(103.33);
  });

  it('increases with reps for a fixed weight', () => {
    const low = estimateOneRepMax(100, 3);
    const high = estimateOneRepMax(100, 10);
    expect(high).toBeGreaterThan(low);
  });

  it('is proportional to weight for a fixed rep count', () => {
    // toBeCloseTo, not toBe: each call rounds to 2dp independently, so
    // exact linear scaling can be off by a cent (233.33 vs 233.34) —
    // that's expected rounding behavior, not a bug.
    expect(estimateOneRepMax(200, 5)).toBeCloseTo(
      estimateOneRepMax(100, 5) * 2,
      1,
    );
  });
});
