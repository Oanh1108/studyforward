import { MigrationInterface, QueryRunner } from "typeorm";

export class Baseline1796879548989 implements MigrationInterface {
    name = 'Baseline1796879548989'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // A database that was built by the server's automatic schema sync already has every table this creates,
        // so there is nothing to do: the migration only records itself as done. A new, empty database gets the tables.
        const existing = await queryRunner.query(`SELECT to_regclass('public.users') AS t`);
        if (existing[0]?.t) return;

        await queryRunner.query(`CREATE TABLE "course_videos" ("id" SERIAL NOT NULL, "title" character varying(200) NOT NULL, "kind" character varying(10) NOT NULL DEFAULT 'test', "testName" character varying(100) NOT NULL, "part" integer NOT NULL DEFAULT '0', "description" text NOT NULL DEFAULT '', "youtubeId" character varying(11), "fileUrl" text, "coverUrl" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_5e6b5d5c573662ae4b15594799b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "course_video_watches" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "videoId" integer NOT NULL, CONSTRAINT "UQ_da7f4f79a41abd9fc442f2899c1" UNIQUE ("userId", "videoId"), CONSTRAINT "PK_241c938aa893a98f8d253dbade6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_afb0e65fc664dee2a61542555b" ON "course_video_watches"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "course_playlist_access" ("userId" integer NOT NULL, "testName" character varying(100) NOT NULL, CONSTRAINT "PK_f4e7f39cdb5ac0128f407a92f8d" PRIMARY KEY ("userId", "testName"))`);
        await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying, "googleId" character varying, "goal" integer NOT NULL DEFAULT '600', "role" character varying NOT NULL DEFAULT 'user', "isLocked" boolean NOT NULL DEFAULT false, "hideFromLeaderboard" boolean NOT NULL DEFAULT false, "currentLanguage" character varying(10) NOT NULL DEFAULT 'en', "avatar" character varying DEFAULT '', "coverImage" character varying DEFAULT '', "currentLevel" character varying(30) NOT NULL DEFAULT 'B1 - Intermediate', "streakDays" integer NOT NULL DEFAULT '0', "todayMinutes" integer NOT NULL DEFAULT '0', "dailyGoalMinutes" integer NOT NULL DEFAULT '25', "totalHours" double precision NOT NULL DEFAULT '0', "xpPoints" integer NOT NULL DEFAULT '0', "reminderEnabled" boolean NOT NULL DEFAULT true, "reminderTime" character varying(10) NOT NULL DEFAULT '20:30', "lastActiveDate" character varying(10) DEFAULT '', "vocabVisibilityConfig" text DEFAULT '', "weeklyTargetDays" integer NOT NULL DEFAULT '7', "studyPurpose" character varying(50) DEFAULT 'communication', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_f382af58ab36057334fb262efd5" UNIQUE ("googleId"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user_activity_logs" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "date" character varying(10) NOT NULL, "minutes" integer NOT NULL DEFAULT '0', "xpEarned" integer NOT NULL DEFAULT '0', "wordsLearned" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8cba6ba151a9dda40181f99386a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_cf5fa113bbf41e3b952096b965" ON "user_activity_logs"  ("userId", "date") `);
        await queryRunner.query(`CREATE TABLE "user_presence" ("userId" integer NOT NULL, "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL, "studying" boolean NOT NULL DEFAULT false, "sessionStartedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_b06e00b58bf86a3772b1251ac02" PRIMARY KEY ("userId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_646a26a1dac294a86495d4ada0" ON "user_presence"  ("lastSeenAt") `);
        await queryRunner.query(`CREATE TYPE "public"."vocabularies_course_enum" AS ENUM('toeic', 'ielts')`);
        await queryRunner.query(`CREATE TABLE "vocabularies" ("id" SERIAL NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'en', "course" "public"."vocabularies_course_enum" NOT NULL DEFAULT 'toeic', "topic" character varying NOT NULL, "word" character varying NOT NULL, "phonetic" character varying, "reading" character varying, "pinyin" character varying, "kana" character varying, "romaji" character varying, "romaja" character varying, "thaiReading" character varying, "partOfSpeech" character varying NOT NULL, "meaning" character varying NOT NULL, "example" text NOT NULL, "exampleTranslation" text, "imageUrl" character varying, "frequency" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_1f0c8d5539ccaf456ebf73cabb5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."user_vocabularies_status_enum" AS ENUM('new', 'learning', 'review', 'mastered')`);
        await queryRunner.query(`CREATE TABLE "user_vocabularies" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "vocabularyId" integer NOT NULL, "status" "public"."user_vocabularies_status_enum" NOT NULL DEFAULT 'new', "correctCount" integer NOT NULL DEFAULT '0', "incorrectCount" integer NOT NULL DEFAULT '0', "nextReviewAt" TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_62d67475dd6d9ac5f77f2176cc2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "custom_vocabularies" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "folderId" integer, "language" character varying(10) NOT NULL DEFAULT 'en', "listName" character varying NOT NULL DEFAULT 'Danh sách của tôi', "word" character varying NOT NULL, "meaning" text, "reading" character varying(255), "ipa" character varying(150), "pinyin" character varying(150), "kana" character varying(150), "romaji" character varying(150), "romaja" character varying(150), "thaiReading" character varying(150), "partOfSpeech" character varying(60), "synonyms" text, "antonyms" text, "example" text, "exampleTranslation" text, "notes" text, "status" character varying(20) NOT NULL DEFAULT 'new', "stage" integer NOT NULL DEFAULT '1', "intervalDays" integer NOT NULL DEFAULT '1', "fsrsState" integer NOT NULL DEFAULT '0', "fsrsDifficulty" double precision NOT NULL DEFAULT '0', "fsrsStability" double precision NOT NULL DEFAULT '0', "fsrsReps" integer NOT NULL DEFAULT '0', "fsrsLapses" integer NOT NULL DEFAULT '0', "fsrsElapsedDays" integer NOT NULL DEFAULT '0', "fsrsScheduledDays" integer NOT NULL DEFAULT '0', "lastReviewedAt" TIMESTAMP, "nextReviewAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c513b875fcd534d871fa50eaebe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_dc807f72e82f1c8be01edb1f58" ON "custom_vocabularies"  ("userId", "language") `);
        await queryRunner.query(`CREATE INDEX "IDX_13c6bd11cf11e93c002be7daea" ON "custom_vocabularies"  ("userId", "word") `);
        await queryRunner.query(`CREATE INDEX "IDX_d7e4e8aa20effca07ccfa099f2" ON "custom_vocabularies"  ("userId", "folderId") `);
        await queryRunner.query(`CREATE TABLE "vocabulary_folders" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "name" character varying NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'en', "description" text, "color" character varying(30) NOT NULL DEFAULT '#3b82f6', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0383486a77c0d5ea1833631c6ec" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7edf210b5e3ef23a980e5a9973" ON "vocabulary_folders"  ("userId", "language") `);
        await queryRunner.query(`CREATE INDEX "IDX_f3a0e847da94df60ed23c13be5" ON "vocabulary_folders"  ("userId", "name") `);
        await queryRunner.query(`CREATE TABLE "vocabulary_study_sessions" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "sessionId" character varying(120) NOT NULL, "mode" character varying(30) NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'en', "folderIds" character varying(255), "totalWords" integer NOT NULL DEFAULT '0', "correctCount" integer NOT NULL DEFAULT '0', "durationSeconds" integer NOT NULL DEFAULT '0', "xpEarned" integer NOT NULL DEFAULT '0', "isCompleted" boolean NOT NULL DEFAULT false, "details" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_12e5585200110f5d39ce22600ba" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_35a704b415815fca525c586b49" ON "vocabulary_study_sessions"  ("userId", "createdAt") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_1613cc100b458623f2cf351ec1" ON "vocabulary_study_sessions"  ("userId", "sessionId") `);
        await queryRunner.query(`CREATE TABLE "admin_logs" ("id" SERIAL NOT NULL, "adminId" integer NOT NULL, "adminEmail" character varying NOT NULL, "adminName" character varying NOT NULL, "action" character varying(60) NOT NULL, "targetType" character varying(50) NOT NULL, "targetId" character varying(50), "details" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1bd116497b175ab12373dcb362b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_03ffb31b4baea3bc1799f54fd8" ON "admin_logs"  ("createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_f4e41c23a7f264a7fb3b8966f4" ON "admin_logs"  ("adminId") `);
        await queryRunner.query(`CREATE TABLE "site_settings" ("key" character varying(64) NOT NULL, "value" text NOT NULL, "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e71167433328a5afb90dda43da0" PRIMARY KEY ("key"))`);
        await queryRunner.query(`CREATE TABLE "lessons" ("id" character varying(50) NOT NULL, "unit" integer NOT NULL DEFAULT '1', "title" character varying(255) NOT NULL, "subtitle" character varying(500) NOT NULL DEFAULT '', "durationMin" integer NOT NULL DEFAULT '10', "xpReward" integer NOT NULL DEFAULT '30', "skill" character varying(30) NOT NULL DEFAULT 'speaking', "level" character varying(30) NOT NULL DEFAULT 'B1', "language" character varying(10) NOT NULL DEFAULT 'en', "orderIndex" integer NOT NULL DEFAULT '1', "content" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9b9a8d455cac672d262d7275730" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user_lesson_progress" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "lessonId" character varying(50) NOT NULL, "status" character varying(30) NOT NULL DEFAULT 'locked', "score" integer NOT NULL DEFAULT '0', "stars" integer NOT NULL DEFAULT '0', "progress" integer NOT NULL DEFAULT '0', "completedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2d52c2d4b5f26e61b3169d3d01a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_b3006a33c883aa4c830d3811de" ON "user_lesson_progress"  ("userId", "lessonId") `);
        await queryRunner.query(`CREATE TABLE "speaking_prompts" ("id" character varying(50) NOT NULL, "topic" character varying(100) NOT NULL, "level" character varying(20) NOT NULL DEFAULT 'B1', "language" character varying(10) NOT NULL DEFAULT 'en', "sentence" text NOT NULL, "ipa" text NOT NULL DEFAULT '', "meaningVi" text NOT NULL DEFAULT '', "hint" text NOT NULL DEFAULT '', "audioKey" character varying(100), "orderIndex" integer NOT NULL DEFAULT '1', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_882171d20e5f07fe2543f747202" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "speaking_history" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'en', "sessionId" uuid, "promptId" character varying(50), "sentence" text NOT NULL, "score" integer NOT NULL DEFAULT '0', "fluency" integer NOT NULL DEFAULT '0', "pronunciation" integer NOT NULL DEFAULT '0', "feedback" text NOT NULL DEFAULT '', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b16e374efd8ad36b641121fb0f1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_042b5fdb42c6552ad5916ea63c" ON "speaking_history"  ("userId", "language") `);
        await queryRunner.query(`CREATE TABLE "speaking_sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" integer NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'en', "topic" character varying(100) NOT NULL, "level" character varying(20) NOT NULL, "mode" character varying(20) NOT NULL, "totalSentences" integer NOT NULL DEFAULT '5', "currentIndex" integer NOT NULL DEFAULT '0', "promptIds" jsonb NOT NULL DEFAULT '[]', "isCompleted" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_7379961605a75a13159dc62952a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "password_reset_tokens" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "token" character varying NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "used" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ab673f0e63eac966762155508ee" UNIQUE ("token"), CONSTRAINT "PK_d16bebd73e844c48bca50ff8d3d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "placement_test_results" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "totalScore" integer NOT NULL, "maxScore" integer NOT NULL, "vocabScore" integer NOT NULL DEFAULT '0', "grammarScore" integer NOT NULL DEFAULT '0', "readingScore" integer NOT NULL DEFAULT '0', "estimatedLevel" character varying(50) NOT NULL, "recommendedAction" character varying(255), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_aa1ce4022358155acbda20dc94a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "user_video_lessons" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "youtubeVideoId" character varying NOT NULL, "title" character varying NOT NULL, "transcriptData" text, "scoreCorrect" integer NOT NULL DEFAULT '0', "scoreTotal" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_81edf9a280c9b341d3b0825cf53" UNIQUE ("userId", "youtubeVideoId"), CONSTRAINT "PK_779f8a2efbc4be2d19cecb48b8f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "youtube_transcript_cache" ("videoId" character varying NOT NULL, "segmentsJson" jsonb NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_78f993f60c378ba9852449d2f7e" PRIMARY KEY ("videoId"))`);
        await queryRunner.query(`CREATE TABLE "learning_paths" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "title" character varying NOT NULL, "description" text, "goal" character varying, "expectedLevel" character varying, "isPrivate" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2f073530d2af4a865296c06274c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "learning_path_sections" ("id" SERIAL NOT NULL, "pathId" integer NOT NULL, "title" character varying NOT NULL, "orderIndex" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f3d0da2fa3e6de90af7ccafe277" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "learning_path_items" ("id" SERIAL NOT NULL, "sectionId" integer NOT NULL, "title" character varying NOT NULL, "type" character varying NOT NULL, "referenceId" character varying, "orderIndex" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_acf0d8464de45c76b8f6e4bb80e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "learning_path_progress" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "itemId" integer NOT NULL, "status" character varying NOT NULL DEFAULT 'completed', "completedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_52e55174ef060a9bb3a34784ef2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "study_notes" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "content" text NOT NULL, "targetType" character varying, "targetId" character varying, "targetName" character varying, "timestamp" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c9fa43020021e8527223cf64cc3" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "todos" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "title" character varying NOT NULL, "note" text, "dueDate" character varying, "priority" character varying NOT NULL DEFAULT 'medium', "isCompleted" boolean NOT NULL DEFAULT false, "linkedType" character varying, "linkedId" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ca8cafd59ca6faaf67995344225" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "dictation_progress" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "itemKey" character varying(200) NOT NULL, "best" integer NOT NULL, "last" integer NOT NULL, "attempts" integer NOT NULL DEFAULT '1', "updatedAt" bigint NOT NULL, CONSTRAINT "UQ_1fb78e22753993a5698b98e388b" UNIQUE ("userId", "itemKey"), CONSTRAINT "PK_9cff76d90f7c6648e969e35007c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_1314a02116c15d7c65384bb3fe" ON "dictation_progress"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "focus_sessions" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "mode" character varying(20) NOT NULL DEFAULT 'flight', "departure" character varying NOT NULL, "destination" character varying NOT NULL, "targetMinutes" integer NOT NULL, "actualMinutes" integer NOT NULL, "status" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_44faba56b36d39a3c0966266864" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "study_boards" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "data" jsonb NOT NULL DEFAULT '{}', "user_id" integer NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8a44e30b1d0217c964aa3a4275d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "user_vocabularies" ADD CONSTRAINT "FK_acc42c563a7bdfc014b7240adf0" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_vocabularies" ADD CONSTRAINT "FK_49560de556302dbe5cf81e6a7cc" FOREIGN KEY ("vocabularyId") REFERENCES "vocabularies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "speaking_sessions" ADD CONSTRAINT "FK_8291a00ff4815adf758b6ed8537" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "placement_test_results" ADD CONSTRAINT "FK_f2be0346ec8ac35df08d94b3cf8" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "study_boards" ADD CONSTRAINT "FK_f448b67698cc63071ef9db5276d" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "study_boards" DROP CONSTRAINT "FK_f448b67698cc63071ef9db5276d"`);
        await queryRunner.query(`ALTER TABLE "placement_test_results" DROP CONSTRAINT "FK_f2be0346ec8ac35df08d94b3cf8"`);
        await queryRunner.query(`ALTER TABLE "speaking_sessions" DROP CONSTRAINT "FK_8291a00ff4815adf758b6ed8537"`);
        await queryRunner.query(`ALTER TABLE "user_vocabularies" DROP CONSTRAINT "FK_49560de556302dbe5cf81e6a7cc"`);
        await queryRunner.query(`ALTER TABLE "user_vocabularies" DROP CONSTRAINT "FK_acc42c563a7bdfc014b7240adf0"`);
        await queryRunner.query(`DROP TABLE "study_boards"`);
        await queryRunner.query(`DROP TABLE "focus_sessions"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_1314a02116c15d7c65384bb3fe"`);
        await queryRunner.query(`DROP TABLE "dictation_progress"`);
        await queryRunner.query(`DROP TABLE "todos"`);
        await queryRunner.query(`DROP TABLE "study_notes"`);
        await queryRunner.query(`DROP TABLE "learning_path_progress"`);
        await queryRunner.query(`DROP TABLE "learning_path_items"`);
        await queryRunner.query(`DROP TABLE "learning_path_sections"`);
        await queryRunner.query(`DROP TABLE "learning_paths"`);
        await queryRunner.query(`DROP TABLE "youtube_transcript_cache"`);
        await queryRunner.query(`DROP TABLE "user_video_lessons"`);
        await queryRunner.query(`DROP TABLE "placement_test_results"`);
        await queryRunner.query(`DROP TABLE "password_reset_tokens"`);
        await queryRunner.query(`DROP TABLE "speaking_sessions"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_042b5fdb42c6552ad5916ea63c"`);
        await queryRunner.query(`DROP TABLE "speaking_history"`);
        await queryRunner.query(`DROP TABLE "speaking_prompts"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b3006a33c883aa4c830d3811de"`);
        await queryRunner.query(`DROP TABLE "user_lesson_progress"`);
        await queryRunner.query(`DROP TABLE "lessons"`);
        await queryRunner.query(`DROP TABLE "site_settings"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f4e41c23a7f264a7fb3b8966f4"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_03ffb31b4baea3bc1799f54fd8"`);
        await queryRunner.query(`DROP TABLE "admin_logs"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_1613cc100b458623f2cf351ec1"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_35a704b415815fca525c586b49"`);
        await queryRunner.query(`DROP TABLE "vocabulary_study_sessions"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f3a0e847da94df60ed23c13be5"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7edf210b5e3ef23a980e5a9973"`);
        await queryRunner.query(`DROP TABLE "vocabulary_folders"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_d7e4e8aa20effca07ccfa099f2"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_13c6bd11cf11e93c002be7daea"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_dc807f72e82f1c8be01edb1f58"`);
        await queryRunner.query(`DROP TABLE "custom_vocabularies"`);
        await queryRunner.query(`DROP TABLE "user_vocabularies"`);
        await queryRunner.query(`DROP TYPE "public"."user_vocabularies_status_enum"`);
        await queryRunner.query(`DROP TABLE "vocabularies"`);
        await queryRunner.query(`DROP TYPE "public"."vocabularies_course_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_646a26a1dac294a86495d4ada0"`);
        await queryRunner.query(`DROP TABLE "user_presence"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_cf5fa113bbf41e3b952096b965"`);
        await queryRunner.query(`DROP TABLE "user_activity_logs"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "course_playlist_access"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_afb0e65fc664dee2a61542555b"`);
        await queryRunner.query(`DROP TABLE "course_video_watches"`);
        await queryRunner.query(`DROP TABLE "course_videos"`);
    }

}
