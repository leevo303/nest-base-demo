/**
 * All supported weight units, as a pure conversion-factor table (see
 * docs/architecture.md §4). Adding a unit is adding one entry here — no
 * other file needs to change.
 */
export const WEIGHT_UNITS: Record<
  string,
  { toKgFactor: number; label: string }
> = {
  kg: { toKgFactor: 1, label: 'Kilograms' },
  lb: { toKgFactor: 0.45359237, label: 'Pounds' },
};
