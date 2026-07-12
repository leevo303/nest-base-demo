/**
 * Volume for a single set: reps × weight. Pure function, independently
 * unit-tested — see docs/api-design.md §3 and CLAUDE.md "Coding style".
 */
export function calculateVolume(reps: number, weight: number): number {
  return Math.round(reps * weight * 100) / 100;
}
