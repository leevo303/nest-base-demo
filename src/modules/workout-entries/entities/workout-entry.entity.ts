import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WorkoutSet } from './workout-set.entity';

/**
 * Deliberately does NOT extend BaseEntity: a logged workout is an
 * append-only record (no update/soft-delete endpoint in scope — see
 * docs/api-design.md), so it doesn't need updatedAt/deletedAt.
 */
@Entity('workout_entries')
export class WorkoutEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  userId: string;

  @Column({ type: 'varchar', length: 255 })
  exerciseName: string;

  /** UTC workout date — see docs/architecture.md §8 (timezone strategy). */
  @Column({ type: 'date' })
  date: string;

  @CreateDateColumn({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @OneToMany(() => WorkoutSet, (set) => set.entry, { cascade: true })
  sets: WorkoutSet[];
}
