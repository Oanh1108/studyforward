import { MigrationInterface, QueryRunner } from 'typeorm';

/** A message may answer an earlier one: direct messages and the lines of the community room. */
export class MessageReplies1798300000000 implements MigrationInterface {
  name = 'MessageReplies1798300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "direct_messages" ADD COLUMN IF NOT EXISTS "replyToId" integer`);
    await queryRunner.query(`ALTER TABLE "community_messages" ADD COLUMN IF NOT EXISTS "replyToId" integer`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "community_messages" DROP COLUMN IF EXISTS "replyToId"`);
    await queryRunner.query(`ALTER TABLE "direct_messages" DROP COLUMN IF EXISTS "replyToId"`);
  }
}
