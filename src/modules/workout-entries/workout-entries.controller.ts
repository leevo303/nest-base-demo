import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseController } from 'core/controllers/api.controller';
import {
  CreateWorkoutEntriesRequestDto,
  GetWorkoutHistoryQueryDto,
} from './dto/request.dto';
import {
  CreateWorkoutEntriesResponseDto,
  WorkoutHistoryResponseDto,
} from './dto/response.dto';
import { WorkoutEntriesService } from './workout-entries.service';

// No @Auth() on this controller — the assignment is explicit: "No
// authentication required — pass userId as a parameter." See CLAUDE.md
// "Repo repurposing note".
@ApiTags('workout-entries')
@Controller('workout-entries')
export class WorkoutEntriesController extends BaseController {
  constructor(private readonly workoutEntriesService: WorkoutEntriesService) {
    super();
  }

  @Post()
  @ApiOperation({ summary: 'Log one or more workout entries (bulk)' })
  @ApiResponse({
    status: 201,
    description: 'Created entries, with both original and normalized units',
    type: CreateWorkoutEntriesResponseDto,
  })
  async create(@Body() body: CreateWorkoutEntriesRequestDto) {
    const created = await this.workoutEntriesService.createBulk(
      body.userId,
      body.entries,
    );

    return this.successResponse(
      { data: { created } },
      CreateWorkoutEntriesResponseDto,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Workout history (filters, cursor pagination)' })
  @ApiResponse({
    status: 200,
    description:
      'Paginated entries. Empty items[] on a valid query with no matches is a 200, not an error.',
    type: WorkoutHistoryResponseDto,
  })
  async findHistory(@Query() query: GetWorkoutHistoryQueryDto) {
    const page = await this.workoutEntriesService.findHistory(
      query.userId,
      {
        exerciseName: query.exerciseName,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        muscleGroup: query.muscleGroup,
      },
      query.unit ?? 'kg',
      query.cursor,
      query.limit ?? 20,
    );

    return this.successResponse(
      {
        data: {
          ...page,
          message: page.items.length
            ? undefined
            : 'No workout entries found for the given filters.',
        },
      },
      WorkoutHistoryResponseDto,
    );
  }
}
