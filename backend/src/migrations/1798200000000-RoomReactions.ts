import { MigrationInterface, QueryRunner } from 'typeorm';

/** One emoji from each account on a line of the community room. */
export class RoomReactions1798200000000 implements MigrationInterface {
  name = 'RoomReactions1798200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "community_reactions" ("id" SERIAL NOT NULL, "messageId" integer NOT NULL, "userId" integer NOT NULL, "emoji" character varying(16) NOT NULL, CONSTRAINT "UQ_community_reactions_one" UNIQUE ("messageId", "userId"), CONSTRAINT "PK_community_reactions" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_community_reactions_message" ON "community_reactions" ("messageId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "community_reactions"`);
  }
}
