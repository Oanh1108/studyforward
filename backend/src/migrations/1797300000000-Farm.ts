import { MigrationInterface, QueryRunner } from 'typeorm';

/** The learner's garden (see farm/). Seeds and produce live in companion_items. */
export class Farm1797300000000 implements MigrationInterface {
  name = 'Farm1797300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "farms" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "plots" jsonb NOT NULL DEFAULT '[]', CONSTRAINT "UQ_farms_userId" UNIQUE ("userId"), CONSTRAINT "PK_farms" PRIMARY KEY ("id"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "farms"`);
  }
}
