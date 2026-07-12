import dataSource from '../../../../typeOrm.config';
import * as exercisesSeed from './exercises.seed.json';
import { Exercise } from '../entities/exercise.entity';

/**
 * Seeds the exercises table from exercises.seed.json. Run after migrations
 * (see package.json's "seed:exercises" script) — this is how the
 * exercise -> muscle group mapping is "configurable" per
 * docs/architecture.md §5: edit the JSON file and re-run this script, no
 * TypeScript changes.
 *
 * Idempotent: upserts by unique `name`, safe to re-run.
 */
async function seedExercises(): Promise<void> {
  await dataSource.initialize();

  const repository = dataSource.getRepository(Exercise);

  for (const entry of exercisesSeed) {
    await repository.upsert(
      {
        name: entry.name,
        muscleGroup: entry.muscleGroup,
        aliases: entry.aliases,
      },
      ['name'],
    );
  }

  console.log(`[seed] Upserted ${exercisesSeed.length} exercises.`);

  await dataSource.destroy();
}

seedExercises().catch((error) => {
  console.error('[seed] Failed to seed exercises:', error);
  process.exitCode = 1;
});
