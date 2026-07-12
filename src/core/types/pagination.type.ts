import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import { toNumber } from 'core/utils';

export class PaginationRequestDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10000)
  @Expose()
  perPage?: number = 10;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Expose()
  page?: number = 1;

  getSkip() {
    return (toNumber(this.page) - 1) * toNumber(this.perPage);
  }
}
