import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ArrayContains, ILike, Repository } from 'typeorm';
import { BaseService } from 'core/services/base.service';
import { Exercise } from './entities/exercise.entity';

@Injectable()
export class ExercisesService extends BaseService<Exercise> {
  constructor(
    @InjectRepository(Exercise)
    private readonly exercisesRepository: Repository<Exercise>,
  ) {
    super(exercisesRepository);
  }

  /**
   * Best-effort lookup: `exerciseName` on a workout entry is free text (see
   * docs/database-schema.md), not a FK, so this matches by exact name or
   * alias rather than assuming every logged name exists in the catalog.
   */
  async findMuscleGroup(exerciseName: string): Promise<string | undefined> {
    const exercise = await this.exercisesRepository.findOne({
      where: [
        { name: ILike(exerciseName) },
        { aliases: ArrayContains([exerciseName]) },
      ],
    });

    return exercise?.muscleGroup;
  }

  /** Exercise names (own name + aliases) belonging to a given muscle group. */
  async findNamesByMuscleGroup(muscleGroup: string): Promise<string[]> {
    const exercises = await this.exercisesRepository.find({
      where: { muscleGroup: ILike(muscleGroup) },
    });

    return exercises.flatMap((exercise) => [
      exercise.name,
      ...exercise.aliases,
    ]);
  }
}
