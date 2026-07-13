import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { calculateVolume } from 'core/calculations/volume';
import { estimateOneRepMax } from 'core/calculations/one-rep-max';
import { UnitConversionService } from 'core/units/unit-conversion.service';
import { WorkoutSet } from 'modules/workout-entries/entities/workout-set.entity';

interface WinningSet {
  reps: number;
  weightKg: number;
  date: string;
}

interface DateRange {
  from: string;
  to: string;
}

export interface PersonalRecordsResult {
  exerciseName: string;
  unit: string;
  maxWeight: { value: number; reps: number; date: string } | null;
  maxVolume: {
    value: number;
    reps: number;
    weight: number;
    date: string;
  } | null;
  estimated1RM: {
    value: number;
    basedOn: { reps: number; weight: number };
    date: string;
  } | null;
  comparison?: {
    current: { maxWeight: number; estimated1RM: number };
    previous: { maxWeight: number; estimated1RM: number };
    delta: { maxWeight: number; estimated1RM: number };
  };
  message?: string;
}

@Injectable()
export class PersonalRecordsService {
  constructor(
    @InjectRepository(WorkoutSet)
    private readonly workoutSetRepository: Repository<WorkoutSet>,
    private readonly unitConversionService: UnitConversionService,
  ) {}

  async getPersonalRecords(
    userId: string,
    exerciseName: string,
    unit: string,
    comparisonRange?: { current: DateRange; previous: DateRange },
  ): Promise<PersonalRecordsResult> {
    this.unitConversionService.assertSupported(unit);

    const [maxWeightSet, maxVolumeSet, best1RMSet] = await Promise.all([
      this.findWinningSet(userId, exerciseName, 'set."weightKg"'),
      this.findWinningSet(userId, exerciseName, '(set.reps * set."weightKg")'),
      this.findWinningSet(
        userId,
        exerciseName,
        '(set."weightKg" * (1 + set.reps / 30.0))',
      ),
    ]);

    if (!maxWeightSet) {
      return {
        exerciseName,
        unit,
        maxWeight: null,
        maxVolume: null,
        estimated1RM: null,
        message: 'No workout data found for this exercise.',
      };
    }

    const result: PersonalRecordsResult = {
      exerciseName,
      unit,
      maxWeight: this.toMaxWeightView(maxWeightSet, unit),
      maxVolume: maxVolumeSet ? this.toMaxVolumeView(maxVolumeSet, unit) : null,
      estimated1RM: best1RMSet ? this.toOneRepMaxView(best1RMSet, unit) : null,
    };

    if (comparisonRange) {
      const [current, previous] = await Promise.all([
        this.getComparisonMetrics(
          userId,
          exerciseName,
          unit,
          comparisonRange.current,
        ),
        this.getComparisonMetrics(
          userId,
          exerciseName,
          unit,
          comparisonRange.previous,
        ),
      ]);

      result.comparison = {
        current,
        previous,
        delta: {
          maxWeight: this.round(current.maxWeight - previous.maxWeight),
          estimated1RM: this.round(
            current.estimated1RM - previous.estimated1RM,
          ),
        },
      };
    }

    return result;
  }

  private async getComparisonMetrics(
    userId: string,
    exerciseName: string,
    unit: string,
    range: DateRange,
  ): Promise<{ maxWeight: number; estimated1RM: number }> {
    const [maxWeightSet, best1RMSet] = await Promise.all([
      this.findWinningSet(userId, exerciseName, 'set."weightKg"', range),
      this.findWinningSet(
        userId,
        exerciseName,
        '(set."weightKg" * (1 + set.reps / 30.0))',
        range,
      ),
    ]);

    return {
      maxWeight: maxWeightSet
        ? this.unitConversionService.fromKg(maxWeightSet.weightKg, unit)
        : 0,
      estimated1RM: best1RMSet
        ? estimateOneRepMax(
            this.unitConversionService.fromKg(best1RMSet.weightKg, unit),
            best1RMSet.reps,
          )
        : 0,
    };
  }

  /**
   * Ranks sets by a raw SQL expression (weightKg / volume / 1RM) and
   * returns only the winner — per docs/flows.md, this must stay a
   * SQL-side ORDER BY ... LIMIT 1, not "fetch everything, reduce in Node,"
   * to hold up at 50k+ rows/user.
   *
   * Joins to workout_entries for userId/exerciseName/date. Profiled
   * against a 55k-entry/165k-set seed: at this volume Postgres chooses a
   * full sequential scan of workout_sets over the join (~35-108ms)
   * rather than per-row index lookups. A denormalized-columns fix was
   * prototyped and measured at ~11-13ms, but rejected — 35-108ms is
   * already well within "performs well," and duplicating userId/
   * exerciseName/date onto every set wasn't judged worth the added
   * schema complexity for that gain. See docs/database-schema.md
   * "Performance verification" for the full trade-off writeup.
   */
  private async findWinningSet(
    userId: string,
    exerciseName: string,
    orderExpression: string,
    range?: DateRange,
  ): Promise<WinningSet | null> {
    const qb = this.workoutSetRepository
      .createQueryBuilder('set')
      .innerJoin('set.entry', 'entry')
      .select('set.reps', 'reps')
      .addSelect('set."weightKg"', 'weightKg')
      // getRawOne() bypasses the entity-hydration path where TypeORM
      // normally converts a `date` column to a plain "YYYY-MM-DD" string;
      // without the cast, node-postgres returns a JS Date object here,
      // which serializes with a timezone-shifted timestamp
      // ("2026-05-19T17:00:00.000Z" instead of "2026-05-20").
      .addSelect('CAST(entry.date AS text)', 'date')
      .where('entry.userId = :userId', { userId })
      .andWhere('entry.exerciseName = :exerciseName', { exerciseName });

    if (range) {
      qb.andWhere('entry.date >= :from', { from: range.from });
      qb.andWhere('entry.date <= :to', { to: range.to });
    }

    qb.orderBy(orderExpression, 'DESC').limit(1);

    const row = await qb.getRawOne<{
      reps: number;
      weightKg: string;
      date: string;
    }>();

    if (!row) {
      return null;
    }

    return {
      reps: row.reps,
      weightKg: parseFloat(row.weightKg),
      date: row.date,
    };
  }

  private toMaxWeightView(winner: WinningSet, unit: string) {
    return {
      value: this.unitConversionService.fromKg(winner.weightKg, unit),
      reps: winner.reps,
      date: winner.date,
    };
  }

  private toMaxVolumeView(winner: WinningSet, unit: string) {
    const weight = this.unitConversionService.fromKg(winner.weightKg, unit);

    return {
      value: calculateVolume(winner.reps, weight),
      reps: winner.reps,
      weight,
      date: winner.date,
    };
  }

  private toOneRepMaxView(winner: WinningSet, unit: string) {
    const weight = this.unitConversionService.fromKg(winner.weightKg, unit);

    return {
      value: estimateOneRepMax(weight, winner.reps),
      basedOn: { reps: winner.reps, weight },
      date: winner.date,
    };
  }

  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
