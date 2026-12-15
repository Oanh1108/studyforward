import { MigrationInterface, QueryRunner } from 'typeorm';

/** The link of each account's own picture on the vocabulary study screen (see users/). */
export class StudyCover1797800000000 implements MigrationInterface {
  name = 'StudyCover1797800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "studyCover" character varying(2000) DEFAULT ''`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "studyCover"`);
  }
}
