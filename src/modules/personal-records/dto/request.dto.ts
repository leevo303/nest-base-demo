import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

/**
 * Comparison (currentFrom/currentTo/previousFrom/previousTo) is
 * intentionally lenient all-or-nothing — see docs/api-design.md §3.
 */
export class GetPersonalRecordsQueryDto {
  @ApiProperty({ example: 'user-123' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    example: 'Bench Press',
    description: 'Exact match (not partial, unlike the history endpoint)',
  })
  @IsString()
  @IsNotEmpty()
  exerciseName: string;

  @ApiProperty({ required: false, default: 'kg' })
  @IsOptional()
  @IsString()
  unit?: string = 'kg';

  @ApiProperty({ required: false, example: '2026-07-01' })
  @IsOptional()
  @IsDateString()
  currentFrom?: string;

  @ApiProperty({ required: false, example: '2026-07-31' })
  @IsOptional()
  @IsDateString()
  currentTo?: string;

  @ApiProperty({ required: false, example: '2026-06-01' })
  @IsOptional()
  @IsDateString()
  previousFrom?: string;

  @ApiProperty({ required: false, example: '2026-06-30' })
  @IsOptional()
  @IsDateString()
  previousTo?: string;
}
