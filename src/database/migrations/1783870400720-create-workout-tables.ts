import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateWorkoutTables1783870400720 implements MigrationInterface {
  name = 'CreateWorkoutTables1783870400720';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Needed for the trigram index below (partial/fuzzy exerciseName match).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);

    await queryRunner.query(
      `CREATE TABLE "workout_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "exerciseName" character varying(255) NOT NULL, "date" date NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_workout_entries_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "workout_sets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "reps" integer NOT NULL, "weight" numeric(8,2) NOT NULL, "unit" character varying(10) NOT NULL, "weightKg" numeric(8,2) NOT NULL, "entryId" uuid NOT NULL, CONSTRAINT "CHK_workout_sets_reps_positive" CHECK ("reps" > 0), CONSTRAINT "CHK_workout_sets_weight_positive" CHECK ("weight" > 0), CONSTRAINT "PK_workout_sets_id" PRIMARY KEY ("id"))`,
    );

    await queryRunner.query(
      `ALTER TABLE "workout_sets" ADD CONSTRAINT "FK_workout_sets_entry" FOREIGN KEY ("entryId") REFERENCES "workout_entries"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // (userId, date DESC, id DESC) — history listing + cursor pagination.
    await queryRunner.query(
      `CREATE INDEX "idx_workout_entries_user_date" ON "workout_entries" ("userId", "date" DESC, "id" DESC)`,
    );
    // (userId, exerciseName) — PR / progress-chart lookups scoped to one exercise.
    await queryRunner.query(
      `CREATE INDEX "idx_workout_entries_user_exercise" ON "workout_entries" ("userId", "exerciseName")`,
    );
    // Trigram GIN index — partial/case-insensitive exerciseName match (plain B-tree can't do this).
    await queryRunner.query(
      `CREATE INDEX "idx_workout_entries_exercise_trgm" ON "workout_entries" USING gin ("exerciseName" gin_trgm_ops)`,
    );
    // FK columns aren't auto-indexed by Postgres — needed for entry -> sets joins.
    await queryRunner.query(
      `CREATE INDEX "idx_workout_sets_entry" ON "workout_sets" ("entryId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_workout_sets_entry"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_workout_entries_exercise_trgm"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_workout_entries_user_exercise"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_workout_entries_user_date"`,
    );
    await queryRunner.query(
      `ALTER TABLE "workout_sets" DROP CONSTRAINT "FK_workout_sets_entry"`,
    );
    await queryRunner.query(`DROP TABLE "workout_sets"`);
    await queryRunner.query(`DROP TABLE "workout_entries"`);
  }
}
