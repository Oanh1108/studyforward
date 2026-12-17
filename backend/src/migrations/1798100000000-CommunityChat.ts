import { MigrationInterface, QueryRunner } from 'typeorm';

/** The public chat room of the community (see messaging/): one table of messages anyone may write. */
export class CommunityChat1798100000000 implements MigrationInterface {
  name = 'CommunityChat1798100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "community_messages" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "body" character varying(500) NOT NULL, "pinned" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_community_messages" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_community_messages_user" ON "community_messages" ("userId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "community_messages"`);
  }
}
