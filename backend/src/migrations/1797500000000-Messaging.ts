import { MigrationInterface, QueryRunner } from 'typeorm';

/** Friends, direct messages and the files sent in them (see messaging/). */
export class Messaging1797500000000 implements MigrationInterface {
  name = 'Messaging1797500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "friendships" ("id" SERIAL NOT NULL, "requesterId" integer NOT NULL, "addresseeId" integer NOT NULL, "pairKey" character varying(24) NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_friendships_pair" UNIQUE ("pairKey"), CONSTRAINT "PK_friendships" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_friendships_requester" ON "friendships" ("requesterId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_friendships_addressee" ON "friendships" ("addresseeId")`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "direct_messages" ("id" SERIAL NOT NULL, "senderId" integer NOT NULL, "recipientId" integer NOT NULL, "pairKey" character varying(24) NOT NULL, "body" text NOT NULL DEFAULT '', "fileId" uuid, "fileName" character varying(200), "fileType" character varying(60), "announcement" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "readAt" TIMESTAMP, "reportedAt" TIMESTAMP, CONSTRAINT "PK_direct_messages" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_direct_messages_pair" ON "direct_messages" ("pairKey", "id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_direct_messages_recipient_unread" ON "direct_messages" ("recipientId", "readAt")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_direct_messages_sender" ON "direct_messages" ("senderId")`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "message_files" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "senderId" integer NOT NULL, "recipientId" integer NOT NULL, "name" character varying(200) NOT NULL, "mimeType" character varying(60) NOT NULL, "data" text NOT NULL, CONSTRAINT "PK_message_files" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_message_files_sender" ON "message_files" ("senderId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "message_files"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "direct_messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "friendships"`);
  }
}
