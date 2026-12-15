import { MigrationInterface, QueryRunner } from 'typeorm';

/** Each account's reading scores and hard lines, video by video (see video-practice/). */
export class VideoPractice1797700000000 implements MigrationInterface {
  name = 'VideoPractice1797700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "video_practice" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "videoId" character varying(11) NOT NULL, "marks" jsonb NOT NULL, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_video_practice" UNIQUE ("userId", "videoId"), CONSTRAINT "PK_video_practice" PRIMARY KEY ("id"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "video_practice"`);
  }
}
