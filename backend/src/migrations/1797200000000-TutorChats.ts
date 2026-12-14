import { MigrationInterface, QueryRunner } from 'typeorm';

/** Saved chats with the AI tutor and the files sent in them (see tutor/). */
export class TutorChats1797200000000 implements MigrationInterface {
  name = 'TutorChats1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "tutor_conversations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" integer NOT NULL, "title" character varying(120) NOT NULL, "messages" jsonb NOT NULL DEFAULT '[]', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_tutor_conversations" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_tutor_conversations_user" ON "tutor_conversations" ("userId")`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "tutor_attachments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "conversationId" uuid NOT NULL, "userId" integer NOT NULL, "name" character varying(200) NOT NULL, "mimeType" character varying(60) NOT NULL, "data" text NOT NULL, CONSTRAINT "PK_tutor_attachments" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_tutor_attachments_conversation" ON "tutor_attachments" ("conversationId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "tutor_attachments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tutor_conversations"`);
  }
}
