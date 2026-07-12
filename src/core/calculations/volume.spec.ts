import { calculateVolume } from './volume';

describe('calculateVolume', () => {
  it('multiplies reps by weight', () => {
    expect(calculateVolume(10, 100)).toBe(1000);
  });

  it('handles fractional weight (e.g. converted from lb)', () => {
    expect(calculateVolume(5, 102.06)).toBe(510.3);
  });

  it('is zero when reps is zero', () => {
    expect(calculateVolume(0, 100)).toBe(0);
  });
});
