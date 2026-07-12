import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateWorkoutSetRequestDto {
  @ApiProperty({ example: 5, description: 'Number of reps in this set' })
  @IsPositive()
  reps: number;

  @ApiProperty({ example: 100, description: 'Weight lifted, in `unit`' })
  @IsPositive()
  weight: number;

  @ApiProperty({
    example: 'kg',
    description:
      'Weight unit. Must be a registered unit (see UnitConversionService); checked at the service layer, not here, since the valid set is config-driven.',
  })
  @IsString()
  @IsNotEmpty()
  unit: string;
}

export class CreateWorkoutEntryItemRequestDto {
  @ApiProperty({ example: '2026-07-01', description: 'Workout date (UTC)' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: 'Bench Press' })
  @IsString()
  @IsNotEmpty()
  exerciseName: string;

  @ApiProperty({ type: [CreateWorkoutSetRequestDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutSetRequestDto)
  sets: CreateWorkoutSetRequestDto[];
}

export class CreateWorkoutEntriesRequestDto {
  @ApiProperty({ example: 'user-123' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ type: [CreateWorkoutEntryItemRequestDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateWorkoutEntryItemRequestDto)
  entries: CreateWorkoutEntryItemRequestDto[];
}

/**
 * Deliberately does NOT extend PaginationRequestDto (page/perPage) — this
 * endpoint uses cursor pagination only, see docs/architecture.md §9.
 */
export class GetWorkoutHistoryQueryDto {
  @ApiProperty({ example: 'user-123' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    required: false,
    description: 'Partial, case-insensitive match',
  })
  @IsOptional()
  @IsString()
  exerciseName?: string;

  @ApiProperty({ required: false, example: '2026-06-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiProperty({ required: false, example: '2026-07-01' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiProperty({ required: false, example: 'chest' })
  @IsOptional()
  @IsString()
  muscleGroup?: string;

  @ApiProperty({ required: false, default: 'kg' })
  @IsOptional()
  @IsString()
  unit?: string = 'kg';

  @ApiProperty({
    required: false,
    description: 'Opaque cursor from a previous page (nextCursor)',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiProperty({ required: false, default: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
