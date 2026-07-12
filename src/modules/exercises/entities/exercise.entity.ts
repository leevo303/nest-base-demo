import { Column, Entity } from 'typeorm';
import { BaseEntity } from 'core/entity/base.entity';

/**
 * Exercise catalog + muscle-group mapping as data, not business logic —
 * see docs/architecture.md §5. Populated by the seed script
 * (modules/exercises/seed/), never by application code paths.
 */
@Entity('exercises')
export class Exercise extends BaseEntity {
  @Column({ type: 'varchar', length: 255, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  muscleGroup?: string;

  @Column({ type: 'text', array: true, default: () => 'ARRAY[]::text[]' })
  aliases: string[];
}
