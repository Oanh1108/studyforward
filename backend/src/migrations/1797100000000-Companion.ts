import { MigrationInterface, QueryRunner } from 'typeorm';

/** Stars on the learner, and the tables for their character, pet and what they own (see companion/). */
export class Companion1797100000000 implements MigrationInterface {
  name = 'Companion1797100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stars" integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "starMinutes" integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "companions" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "preset" character varying(10) NOT NULL, "name" character varying(30) NOT NULL, "fullness" integer NOT NULL DEFAULT 100, "fullnessAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "outfit" jsonb NOT NULL DEFAULT '{}', "petKind" character varying(10), "petName" character varying(30), "petFullness" integer NOT NULL DEFAULT 100, "petFullnessAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_companions_userId" UNIQUE ("userId"), CONSTRAINT "PK_companions" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "companion_items" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "itemId" character varying(40) NOT NULL, "qty" integer NOT NULL DEFAULT 1, CONSTRAINT "UQ_companion_items_user_item" UNIQUE ("userId", "itemId"), CONSTRAINT "PK_companion_items" PRIMARY KEY ("id"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "companion_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "companions"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "starMinutes"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "stars"`);
  }
}
