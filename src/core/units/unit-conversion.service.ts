import { HttpStatus, Injectable } from '@nestjs/common';
import { MessageCode } from 'core/constants/message.code';
import { HttpException } from 'core/types/httpException.type';
import { WEIGHT_UNITS } from './weight-units.registry';

@Injectable()
export class UnitConversionService {
  isSupported(unit: string): boolean {
    return Object.prototype.hasOwnProperty.call(WEIGHT_UNITS, unit);
  }

  /** Throws the same structured 400 as toKg/fromKg, without needing a value. */
  assertSupported(unit: string): void {
    if (!this.isSupported(unit)) {
      throw this.unsupportedUnitError(unit);
    }
  }

  supportedUnits(): string[] {
    return Object.keys(WEIGHT_UNITS);
  }

  toKg(unit: string, value: number): number {
    const entry = WEIGHT_UNITS[unit];

    if (!entry) {
      throw this.unsupportedUnitError(unit);
    }

    return this.round(value * entry.toKgFactor);
  }

  fromKg(kgValue: number, targetUnit: string): number {
    const entry = WEIGHT_UNITS[targetUnit];

    if (!entry) {
      throw this.unsupportedUnitError(targetUnit);
    }

    return this.round(kgValue / entry.toKgFactor);
  }

  private unsupportedUnitError(unit: string): HttpException<unknown> {
    return new HttpException({
      statusCode: HttpStatus.BAD_REQUEST,
      messageCode: MessageCode.UNSUPPORTED_UNIT,
      message: `Unsupported weight unit "${unit}". Supported units: ${this.supportedUnits().join(', ')}.`,
    });
  }

  /** Round to 2 decimal places — matches the numeric(8,2) storage columns. */
  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
