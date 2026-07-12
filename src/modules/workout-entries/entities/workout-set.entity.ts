import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WorkoutEntry } from './workout-entry.entity';

/** Numeric columns come back as strings from pg by default; keep them as JS numbers. */
const numericTransformer = {
  to: (value: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('workout_sets')
export class WorkoutSet {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  reps: number;

  @Column({
    type: 'numeric',
    precision: 8,
    scale: 2,
    transformer: numericTransformer,
  })
  weight: number;

  @Column({ type: 'varchar', length: 10 })
  unit: string;

  /** Normalized to kg at write time — see docs/database-schema.md. */
  @Column({
    type: 'numeric',
    precision: 8,
    scale: 2,
    transformer: numericTransformer,
  })
  weightKg: number;

  @Column({ type: 'uuid' })
  entryId: string;

  @ManyToOne(() => WorkoutEntry, (entry) => entry.sets, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'entryId' })
  entry: WorkoutEntry;
}
