import { MigrationInterface, QueryRunner } from 'typeorm';

/** Private study groups and who belongs to them (see study-groups/). */
export class StudyGroups1797400000000 implements MigrationInterface {
  name = 'StudyGroups1797400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "study_groups" ("id" SERIAL NOT NULL, "ownerId" integer NOT NULL, "name" character varying(60) NOT NULL, "code" character varying(16) NOT NULL, "kind" character varying(8) NOT NULL DEFAULT 'fixed', "media" character varying(8) NOT NULL DEFAULT 'quiet', "meetLink" character varying(100) NOT NULL DEFAULT '', "endedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_study_groups" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_study_groups_code" ON "study_groups" ("code")`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "study_group_members" ("id" SERIAL NOT NULL, "groupId" integer NOT NULL, "userId" integer NOT NULL, "status" character varying(8) NOT NULL, "active" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_study_group_members" UNIQUE ("groupId", "userId"), CONSTRAINT "PK_study_group_members" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_study_group_members_user" ON "study_group_members" ("userId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "study_group_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "study_groups"`);
  }
}
