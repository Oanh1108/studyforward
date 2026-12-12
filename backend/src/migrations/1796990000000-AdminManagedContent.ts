import { MigrationInterface, QueryRunner } from 'typeorm';

/** Tables for the content an admin manages: listening lessons, custom conversation scenarios, a recording per speaking sentence. */
export class AdminManagedContent1796990000000 implements MigrationInterface {
  name = 'AdminManagedContent1796990000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "listening_lessons" ("id" SERIAL NOT NULL, "title" character varying(200) NOT NULL, "category" character varying(100) NOT NULL DEFAULT '', "level" character varying(10) NOT NULL DEFAULT 'B1', "description" text NOT NULL DEFAULT '', "audioUrl" text NOT NULL, "transcript" text NOT NULL DEFAULT '', "fileUrl" text, "fileName" character varying(200), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_listening_lessons" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "communication_scenarios" ("id" SERIAL NOT NULL, "tag" character varying(100) NOT NULL, "title" character varying(100) NOT NULL, "description" character varying(300) NOT NULL DEFAULT '', "level" character varying(4) NOT NULL DEFAULT 'A2', "roleLabel" character varying(100) NOT NULL, "aiRole" character varying(300) NOT NULL, "userRole" character varying(300) NOT NULL, "setting" character varying(300) NOT NULL, "goals" jsonb NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_communication_scenarios" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "library_videos" ("id" character varying(11) NOT NULL, "title" character varying(200) NOT NULL, "series" character varying(100) NOT NULL DEFAULT '', "level" character varying(2) NOT NULL DEFAULT 'B1', "seconds" integer NOT NULL DEFAULT 0, "hidden" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_library_videos" PRIMARY KEY ("id"))`);
    await queryRunner.query(`ALTER TABLE "speaking_prompts" ADD COLUMN IF NOT EXISTS "audioUrl" text`);
    await queryRunner.query(`ALTER TABLE "speaking_prompts" ADD COLUMN IF NOT EXISTS "disabled" boolean NOT NULL DEFAULT false`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "speaking_prompts" DROP COLUMN IF EXISTS "audioUrl"`);
    await queryRunner.query(`ALTER TABLE "speaking_prompts" DROP COLUMN IF EXISTS "disabled"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "communication_scenarios"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "listening_lessons"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "library_videos"`);
  }
}
