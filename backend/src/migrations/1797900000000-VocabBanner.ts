import { MigrationInterface, QueryRunner } from 'typeorm';

/** The link of each account's own picture on the vocabulary folder banner (see users/). */
export class VocabBanner1797900000000 implements MigrationInterface {
  name = 'VocabBanner1797900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vocabBanner" character varying(2000) DEFAULT ''`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "vocabBanner"`);
  }
}
