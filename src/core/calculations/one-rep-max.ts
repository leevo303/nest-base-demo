/**
 * Estimated one-rep max via the Epley formula. Pure function, independently
 * unit-tested — never inline this math in a service (see docs/api-design.md
 * §3 and CLAUDE.md "Coding style").
 *
 * Note: unlike Brzycki, Epley does not collapse to exactly `weight` at
 * reps = 1 — it still applies the +1/30 extrapolation.
 */
export function estimateOneRepMax(weight: number, reps: number): number {
  const value = weight * (1 + reps / 30);

  return Math.round(value * 100) / 100;
}
