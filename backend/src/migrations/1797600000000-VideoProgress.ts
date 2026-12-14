import { MigrationInterface, QueryRunner } from 'typeorm';

/** Video lengths, and where each account stopped in a video it has not finished (see courses/). */
export class VideoProgress1797600000000 implements MigrationInterface {
  name = 'VideoProgress1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "course_videos" ADD COLUMN IF NOT EXISTS "durationSeconds" integer`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "course_video_progress" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "videoId" integer NOT NULL, "positionSeconds" integer NOT NULL, "durationSeconds" integer, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_course_video_progress" UNIQUE ("userId", "videoId"), CONSTRAINT "PK_course_video_progress" PRIMARY KEY ("id"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "course_video_progress"`);
    await queryRunner.query(`ALTER TABLE "course_videos" DROP COLUMN IF EXISTS "durationSeconds"`);
  }
}
