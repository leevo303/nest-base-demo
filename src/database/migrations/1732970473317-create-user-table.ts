import * as crypto from 'crypto';
import { hashPassword } from 'core/utils';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { config } from 'dotenv';

config();

export class CreateUserTable1732970473317 implements MigrationInterface {
  name = 'CreateUserTable1732970473317';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."users_status_enum" AS ENUM('ACTIVE', 'INACTIVE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP DEFAULT now(), "deletedAt" TIMESTAMP, "role" character varying(50) NOT NULL, "avatar" character varying, "name" character varying(100) NOT NULL, "email" character varying NOT NULL, "gender" character varying, "birthDate" date, "userName" character varying(255) NOT NULL, "password" character varying(255) NOT NULL, "status" "public"."users_status_enum" NOT NULL DEFAULT 'ACTIVE', CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );

    const plainPassword =
      process.env.SEED_ADMIN_PASSWORD ||
      crypto.randomBytes(12).toString('base64url');

    if (!process.env.SEED_ADMIN_PASSWORD) {
      console.warn(
        `[seed] SEED_ADMIN_PASSWORD not set — generated root password: ${plainPassword}\n` +
          '[seed] Save this now, it will not be shown again.',
      );
    }

    const password = await hashPassword(plainPassword);

    await queryRunner.query(
      `INSERT INTO "users" ("userName", "email", "name", "role", "password","gender")
                 VALUES ('root', 'admin@example.com', 'Administrator', 'ROOT', '${password}','FEMALE')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_status_enum"`);
  }
}
