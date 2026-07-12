import { Global, Module } from '@nestjs/common';
import { UnitConversionService } from './unit-conversion.service';

@Global()
@Module({
  providers: [UnitConversionService],
  exports: [UnitConversionService],
})
export class UnitsModule {}
