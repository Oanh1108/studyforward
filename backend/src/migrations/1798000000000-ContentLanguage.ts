import { MigrationInterface, QueryRunner } from 'typeorm';

/** Each language is its own course, so what an admin adds belongs to one of them; everything so far is English. */
const TABLES = ['course_videos', 'library_videos', 'listening_lessons', 'communication_scenarios'];

export class ContentLanguage1798000000000 implements MigrationInterface {
  name = 'ContentLanguage1798000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "language" character varying(5) NOT NULL DEFAULT 'en'`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS "language"`);
  }
}
