import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { BaseController } from 'core/controllers/api.controller';
import { GetPersonalRecordsQueryDto } from './dto/request.dto';
import { PersonalRecordsResponseDto } from './dto/response.dto';
import { PersonalRecordsService } from './personal-records.service';

// No @Auth() — see CLAUDE.md "Repo repurposing note".
@ApiTags('personal-records')
@Controller('workout-entries/personal-records')
export class PersonalRecordsController extends BaseController {
  constructor(private readonly personalRecordsService: PersonalRecordsService) {
    super();
  }

  @Get()
  @ApiOperation({
    summary:
      'Personal records for an exercise: max weight, max volume, estimated 1RM',
  })
  @ApiResponse({ status: 200, type: PersonalRecordsResponseDto })
  async getPersonalRecords(@Query() query: GetPersonalRecordsQueryDto) {
    const { currentFrom, currentTo, previousFrom, previousTo } = query;
    const comparisonRange =
      currentFrom && currentTo && previousFrom && previousTo
        ? {
            current: { from: currentFrom, to: currentTo },
            previous: { from: previousFrom, to: previousTo },
          }
        : undefined;

    const records = await this.personalRecordsService.getPersonalRecords(
      query.userId,
      query.exerciseName,
      query.unit ?? 'kg',
      comparisonRange,
    );

    return this.successResponse({ data: records }, PersonalRecordsResponseDto);
  }
}
