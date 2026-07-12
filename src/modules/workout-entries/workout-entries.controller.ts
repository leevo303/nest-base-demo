import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseController } from 'core/controllers/api.controller';
import { CreateWorkoutEntriesRequestDto } from './dto/request.dto';
import { CreateWorkoutEntriesResponseDto } from './dto/response.dto';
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
}
