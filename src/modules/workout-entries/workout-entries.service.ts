import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { BaseService } from 'core/services/base.service';
import { UnitConversionService } from 'core/units/unit-conversion.service';
import { ExercisesService } from 'modules/exercises/exercises.service';
import { WorkoutEntry } from './entities/workout-entry.entity';
import { WorkoutSet } from './entities/workout-set.entity';
import { CreateWorkoutEntryItemRequestDto } from './dto/request.dto';
import { decodeCursor, encodeCursor } from './cursor.util';

export interface WorkoutHistoryFilters {
  exerciseName?: string;
  dateFrom?: string;
  dateTo?: string;
  muscleGroup?: string;
}

export interface WorkoutHistorySetView {
  id: string;
  reps: number;
  weight: number;
  unit: string;
  weightKg: number;
}

export interface WorkoutHistoryEntryView {
  id: string;
  userId: string;
  date: string;
  exerciseName: string;
  sets: WorkoutHistorySetView[];
}

export interface WorkoutHistoryPage {
  items: WorkoutHistoryEntryView[];
  nextCursor: string | null;
  hasMore: boolean;
}

@Injectable()
export class WorkoutEntriesService extends BaseService<WorkoutEntry> {
  constructor(
    @InjectRepository(WorkoutEntry)
    private readonly workoutEntryRepository: Repository<WorkoutEntry>,
    private readonly unitConversionService: UnitConversionService,
    private readonly exercisesService: ExercisesService,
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

  /**
   * Feature 2 — cursor-paginated history, per docs/architecture.md §9 and
   * docs/flows.md's edge-case matrix (empty result is a normal 200, not an
   * error — the controller adds the "no data" message, this just returns
   * an empty page).
   *
   * Two-step query on purpose: TypeORM's take()/skip() operate on *joined
   * rows*, not distinct parent entities, when combined with
   * leftJoinAndSelect on a one-to-many (sets) — an entry with 3 sets would
   * count as 3 rows toward the limit. Step 1 resolves just the page of
   * entry ids (no join); step 2 loads those specific entries with their
   * sets attached.
   */
  async findHistory(
    userId: string,
    filters: WorkoutHistoryFilters,
    unit: string,
    cursor: string | undefined,
    limit: number,
  ): Promise<WorkoutHistoryPage> {
    this.unitConversionService.assertSupported(unit);

    let muscleGroupNames: string[] | undefined;
    if (filters.muscleGroup) {
      muscleGroupNames = await this.exercisesService.findNamesByMuscleGroup(
        filters.muscleGroup,
      );

      if (!muscleGroupNames.length) {
        return { items: [], nextCursor: null, hasMore: false };
      }
    }

    const idQuery = this.workoutEntryRepository
      .createQueryBuilder('entry')
      .select('entry.id')
      .where('entry.userId = :userId', { userId })
      .orderBy('entry.date', 'DESC')
      .addOrderBy('entry.id', 'DESC')
      .take(limit + 1);

    if (filters.exerciseName) {
      idQuery.andWhere('entry.exerciseName ILIKE :exerciseName', {
        exerciseName: `%${filters.exerciseName}%`,
      });
    }
    if (filters.dateFrom) {
      idQuery.andWhere('entry.date >= :dateFrom', {
        dateFrom: filters.dateFrom,
      });
    }
    if (filters.dateTo) {
      idQuery.andWhere('entry.date <= :dateTo', { dateTo: filters.dateTo });
    }
    if (muscleGroupNames) {
      idQuery.andWhere('entry.exerciseName IN (:...muscleGroupNames)', {
        muscleGroupNames,
      });
    }
    if (cursor) {
      const decoded = decodeCursor(cursor);
      // Row-value comparison, not an OR-of-ANDs Brackets tree: Postgres can
      // push (date, id) < (x, y) straight into the composite index's Index
      // Cond, giving true O(1) keyset pagination regardless of page depth.
      // The OR-of-ANDs form looks equivalent but only becomes a post-scan
      // Filter — confirmed via EXPLAIN ANALYZE against 55k seeded rows: the
      // OR form took ~19ms at a mid-depth cursor (scanning + discarding
      // ~25k rows first), this form takes ~1.9ms at any depth, same as
      // page 1. See docs/database-schema.md "Performance verification".
      idQuery.andWhere('(entry.date, entry.id) < (:cursorDate, :cursorId)', {
        cursorDate: decoded.date,
        cursorId: decoded.id,
      });
    }

    const page = await idQuery.getMany();
    const hasMore = page.length > limit;
    const pageIds = (hasMore ? page.slice(0, limit) : page).map(
      (entry) => entry.id,
    );

    if (!pageIds.length) {
      return { items: [], nextCursor: null, hasMore: false };
    }

    const fullEntries = await this.workoutEntryRepository.find({
      where: { id: In(pageIds) },
      relations: ['sets'],
    });
    const entriesById = new Map(fullEntries.map((entry) => [entry.id, entry]));
    const orderedEntries = pageIds
      .map((id) => entriesById.get(id))
      .filter((entry): entry is WorkoutEntry => Boolean(entry));

    const lastEntry = orderedEntries[orderedEntries.length - 1];
    const nextCursor = hasMore
      ? encodeCursor({ date: lastEntry.date, id: lastEntry.id })
      : null;

    const items: WorkoutHistoryEntryView[] = orderedEntries.map((entry) => ({
      id: entry.id,
      userId: entry.userId,
      date: entry.date,
      exerciseName: entry.exerciseName,
      sets: entry.sets.map((set) => ({
        id: set.id,
        reps: set.reps,
        weight: this.unitConversionService.fromKg(set.weightKg, unit),
        unit,
        weightKg: set.weightKg,
      })),
    }));

    return { items, nextCursor, hasMore };
  }
}
