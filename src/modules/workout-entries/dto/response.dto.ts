import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

export class WorkoutSetResponseDto {
  @Expose()
  @ApiProperty({ example: 'uuid' })
  id: string;

  @Expose()
  @ApiProperty({ example: 5 })
  reps: number;

  @Expose()
  @ApiProperty({ example: 100, description: 'As originally submitted' })
  weight: number;

  @Expose()
  @ApiProperty({ example: 'kg' })
  unit: string;

  @Expose()
  @ApiProperty({ example: 100, description: 'Normalized to kg' })
  weightKg: number;
}

export class WorkoutEntryResponseDto {
  @Expose()
  @ApiProperty({ example: 'uuid' })
  id: string;

  @Expose()
  @ApiProperty({ example: 'user-123' })
  userId: string;

  @Expose()
  @ApiProperty({ example: '2026-07-01' })
  date: string;

  @Expose()
  @ApiProperty({ example: 'Bench Press' })
  exerciseName: string;

  @Expose()
  @Type(() => WorkoutSetResponseDto)
  @ApiProperty({ type: [WorkoutSetResponseDto] })
  sets: WorkoutSetResponseDto[];
}

export class CreateWorkoutEntriesResponseDto {
  @Expose()
  @Type(() => WorkoutEntryResponseDto)
  @ApiProperty({ type: [WorkoutEntryResponseDto] })
  created: WorkoutEntryResponseDto[];
}

export class WorkoutHistoryResponseDto {
  @Expose()
  @Type(() => WorkoutEntryResponseDto)
  @ApiProperty({ type: [WorkoutEntryResponseDto] })
  items: WorkoutEntryResponseDto[];

  @Expose()
  @ApiProperty({ example: 'opaque-cursor-string', nullable: true })
  nextCursor: string | null;

  @Expose()
  @ApiProperty({ example: false })
  hasMore: boolean;

  @Expose()
  @ApiProperty({
    required: false,
    example: 'No workout entries found for the given filters.',
  })
  message?: string;
}
