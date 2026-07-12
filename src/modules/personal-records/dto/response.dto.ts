import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

export class MaxWeightRecordDto {
  @Expose()
  @ApiProperty({ example: 120 })
  value: number;

  @Expose()
  @ApiProperty({ example: 3 })
  reps: number;

  @Expose()
  @ApiProperty({ example: '2026-06-10' })
  date: string;
}

export class MaxVolumeRecordDto {
  @Expose()
  @ApiProperty({ example: 1000 })
  value: number;

  @Expose()
  @ApiProperty({ example: 10 })
  reps: number;

  @Expose()
  @ApiProperty({ example: 100 })
  weight: number;

  @Expose()
  @ApiProperty({ example: '2026-05-20' })
  date: string;
}

class OneRepMaxBasedOnDto {
  @Expose()
  @ApiProperty({ example: 5 })
  reps: number;

  @Expose()
  @ApiProperty({ example: 115 })
  weight: number;
}

export class OneRepMaxRecordDto {
  @Expose()
  @ApiProperty({ example: 131.3 })
  value: number;

  @Expose()
  @Type(() => OneRepMaxBasedOnDto)
  @ApiProperty({ type: OneRepMaxBasedOnDto })
  basedOn: OneRepMaxBasedOnDto;

  @Expose()
  @ApiProperty({ example: '2026-06-28' })
  date: string;
}

class ComparisonMetricsDto {
  @Expose()
  @ApiProperty({ example: 120 })
  maxWeight: number;

  @Expose()
  @ApiProperty({ example: 131.3 })
  estimated1RM: number;
}

export class PrComparisonDto {
  @Expose()
  @Type(() => ComparisonMetricsDto)
  @ApiProperty({ type: ComparisonMetricsDto })
  current: ComparisonMetricsDto;

  @Expose()
  @Type(() => ComparisonMetricsDto)
  @ApiProperty({ type: ComparisonMetricsDto })
  previous: ComparisonMetricsDto;

  @Expose()
  @Type(() => ComparisonMetricsDto)
  @ApiProperty({ type: ComparisonMetricsDto })
  delta: ComparisonMetricsDto;
}

export class PersonalRecordsResponseDto {
  @Expose()
  @ApiProperty({ example: 'Bench Press' })
  exerciseName: string;

  @Expose()
  @ApiProperty({ example: 'kg' })
  unit: string;

  @Expose()
  @Type(() => MaxWeightRecordDto)
  @ApiProperty({ type: MaxWeightRecordDto, nullable: true })
  maxWeight: MaxWeightRecordDto | null;

  @Expose()
  @Type(() => MaxVolumeRecordDto)
  @ApiProperty({ type: MaxVolumeRecordDto, nullable: true })
  maxVolume: MaxVolumeRecordDto | null;

  @Expose()
  @Type(() => OneRepMaxRecordDto)
  @ApiProperty({ type: OneRepMaxRecordDto, nullable: true })
  estimated1RM: OneRepMaxRecordDto | null;

  @Expose()
  @Type(() => PrComparisonDto)
  @ApiProperty({ type: PrComparisonDto, required: false })
  comparison?: PrComparisonDto;

  @Expose()
  @ApiProperty({
    required: false,
    example: 'No workout data found for this exercise.',
  })
  message?: string;
}
