import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { BaseService } from 'core/services/base.service';
import { UnitConversionService } from 'core/units/unit-conversion.service';
import { WorkoutEntry } from './entities/workout-entry.entity';
import { WorkoutSet } from './entities/workout-set.entity';
import { CreateWorkoutEntryItemRequestDto } from './dto/request.dto';

@Injectable()
export class WorkoutEntriesService extends BaseService<WorkoutEntry> {
  constructor(
    @InjectRepository(WorkoutEntry)
    private readonly workoutEntryRepository: Repository<WorkoutEntry>,
    private readonly unitConversionService: UnitConversionService,
  ) {
    super(workoutEntryRepository);
  }

  /**
   * Bulk-logs entries for a user. Per docs/flows.md "Bulk logging flow":
   * unit conversion (which can fail on an unsupported unit) happens for
   * every set up front, before any row is written — so a bad unit in
   * entry 5 of 5 never leaves entries 1-4 partially persisted.
   */
  async createBulk(
    userId: string,
    entries: CreateWorkoutEntryItemRequestDto[],
  ): Promise<WorkoutEntry[]> {
    const entities = entries.map((entryDto) =>
      this.buildEntry(userId, entryDto),
    );

    return this.saveAll(entities);
  }

  private buildEntry(
    userId: string,
    entryDto: CreateWorkoutEntryItemRequestDto,
  ): WorkoutEntry {
    const entry = new WorkoutEntry();
    entry.userId = userId;
    entry.exerciseName = entryDto.exerciseName;
    entry.date = entryDto.date;
    entry.sets = entryDto.sets.map((setDto) => {
      const set = new WorkoutSet();
      set.reps = setDto.reps;
      set.weight = setDto.weight;
      set.unit = setDto.unit;
      set.weightKg = this.unitConversionService.toKg(
        setDto.unit,
        setDto.weight,
      );

      return set;
    });

    return entry;
  }

  @Transactional()
  private async saveAll(entities: WorkoutEntry[]): Promise<WorkoutEntry[]> {
    return Promise.all(
      entities.map((entity) => this.workoutEntryRepository.save(entity)),
    );
  }
}
