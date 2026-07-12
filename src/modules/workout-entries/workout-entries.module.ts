import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WorkoutEntry } from './entities/workout-entry.entity';
import { WorkoutSet } from './entities/workout-set.entity';
import { WorkoutEntriesController } from './workout-entries.controller';
import { WorkoutEntriesService } from './workout-entries.service';
import { ExercisesModule } from 'modules/exercises/exercises.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([WorkoutEntry, WorkoutSet]),
    ExercisesModule,
  ],
  controllers: [WorkoutEntriesController],
  providers: [WorkoutEntriesService],
  exports: [WorkoutEntriesService],
})
export class WorkoutEntriesModule {}
