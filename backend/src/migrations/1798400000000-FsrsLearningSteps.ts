import { MigrationInterface, QueryRunner } from 'typeorm';

/** The learning step a word is at, so a word learnt in minutes (1m, 10m) carries on from the right step. */
export class FsrsLearningSteps1798400000000 implements MigrationInterface {
  name = 'FsrsLearningSteps1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "custom_vocabularies" ADD COLUMN IF NOT EXISTS "fsrsLearningSteps" integer NOT NULL DEFAULT 0`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "custom_vocabularies" DROP COLUMN IF EXISTS "fsrsLearningSteps"`);
  }
}
