import { UnitConversionService } from './unit-conversion.service';
import { HttpException } from 'core/types/httpException.type';

describe('UnitConversionService', () => {
  let service: UnitConversionService;

  beforeEach(() => {
    service = new UnitConversionService();
  });

  describe('isSupported / supportedUnits', () => {
    it('reports kg and lb as supported', () => {
      expect(service.isSupported('kg')).toBe(true);
      expect(service.isSupported('lb')).toBe(true);
      expect(service.supportedUnits()).toEqual(
        expect.arrayContaining(['kg', 'lb']),
      );
    });

    it('reports an unregistered unit as unsupported', () => {
      expect(service.isSupported('stone')).toBe(false);
    });
  });

  describe('assertSupported', () => {
    it('does not throw for a supported unit', () => {
      expect(() => service.assertSupported('kg')).not.toThrow();
    });

    it('throws the same structured 400 as toKg/fromKg for an unsupported unit', () => {
      expect(() => service.assertSupported('stone')).toThrow(HttpException);
    });
  });

  describe('toKg', () => {
    it('is a no-op for kg', () => {
      expect(service.toKg('kg', 100)).toBe(100);
    });

    it('converts lb to kg correctly', () => {
      // 225 lb * 0.45359237 = 102.0582825 -> rounded to 2dp
      expect(service.toKg('lb', 225)).toBe(102.06);
    });

    it('throws a structured 400 for an unsupported unit', () => {
      expect(() => service.toKg('stone', 100)).toThrow(HttpException);
      try {
        service.toKg('stone', 100);
        fail('expected toKg to throw');
      } catch (err) {
        expect((err as HttpException<unknown>).statusCode).toBe(400);
        expect((err as HttpException<unknown>).messageCode).toBe(
          'UNSUPPORTED_UNIT',
        );
      }
    });
  });

  describe('fromKg', () => {
    it('is a no-op for kg', () => {
      expect(service.fromKg(100, 'kg')).toBe(100);
    });

    it('converts kg back to lb correctly', () => {
      expect(service.fromKg(102.06, 'lb')).toBeCloseTo(225, 1);
    });

    it('round-trips kg -> lb -> kg within rounding tolerance', () => {
      const originalKg = 100;
      const asLb = service.fromKg(originalKg, 'lb');
      const backToKg = service.toKg('lb', asLb);
      expect(backToKg).toBeCloseTo(originalKg, 1);
    });

    it('throws a structured 400 for an unsupported unit', () => {
      expect(() => service.fromKg(100, 'stone')).toThrow(HttpException);
    });
  });
});
