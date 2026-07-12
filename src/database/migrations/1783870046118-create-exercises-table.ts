import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateExercisesTable1783870046118 implements MigrationInterface {
  name = 'CreateExercisesTable1783870046118';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // "name" is UNIQUE below, which already gives it a backing index —
    // no separate CREATE INDEX needed (see docs/database-schema.md).
    await queryRunner.query(
      `CREATE TABLE "exercises" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP DEFAULT now(), "deletedAt" TIMESTAMP, "name" character varying(255) NOT NULL, "muscleGroup" character varying(100), "aliases" text[] NOT NULL DEFAULT ARRAY[]::text[], CONSTRAINT "UQ_exercises_name" UNIQUE ("name"), CONSTRAINT "PK_exercises_id" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "exercises"`);
  }
}
