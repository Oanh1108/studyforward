import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { VocabularyModule } from './vocabulary/vocabulary.module.js';
import { AdminModule } from './admin/admin.module.js';
import { CoursesModule } from './courses/courses.module.js';
import { SpeakingModule } from './speaking/speaking.module.js';
import { TutorModule } from './tutor/tutor.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { PlacementTestModule } from './placement-test/placement-test.module.js';
import { MediaModule } from './media/media.module.js';
import { LearningPathsModule } from './learning-paths/learning-paths.module.js';
import { NotesModule } from './notes/notes.module.js';
import { TodosModule } from './todos/todos.module.js';
import { DictationModule } from './dictation/dictation.module.js';
import { FocusModule } from './focus/focus.module.js';
import { StudyBoardsModule } from './study-boards/study-boards.module.js';
import { CompanionModule } from './companion/companion.module.js';
import { FarmModule } from './farm/farm.module.js';
import { CommunicationModule } from './communication/communication.module.js';
import { LibraryModule } from './library/library.module.js';
import { StudyGroupsModule } from './study-groups/study-groups.module.js';
import { VideoPracticeModule } from './video-practice/video-practice.module.js';
import { NewsModule } from './news/news.module.js';
import { removeDuplicateVideoLessons } from './database/dedupe.js';
import { ENTITIES } from './database/entities.js';
import { connectionFromEnv, type Connection } from './database/connection.js';

/**
 * "synchronize" is about to add the rule that one account saves a video once; copies already in the database would
 * make that fail and stop the server, so they are cleared first (and kept aside, see removeDuplicateVideoLessons).
 */
async function removeDuplicatesBeforeSync(connection: Connection) {
  const { Client } = await import('pg');
  const client = new Client(
    connection.url
      ? { connectionString: connection.url, ssl: connection.ssl }
      : { host: connection.host, port: connection.port, user: connection.username, password: connection.password, database: connection.database, ssl: connection.ssl },
  );
  await client.connect();
  try {
    const removed = await removeDuplicateVideoLessons(client);
    if (removed > 0) console.warn(`[database] ${removed} bài YouTube trùng đã được gom lại (bản sao lưu: user_video_lessons_removed_duplicates).`);
  } finally {
    await client.end();
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // A generous ceiling for every route; login and password routes set a much lower one of their own.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    TypeOrmModule.forRootAsync({
      useFactory: async () => {
        const connection = connectionFromEnv();
        await removeDuplicatesBeforeSync(connection);
        return {
          type: 'postgres',
          ...connection,
          entities: ENTITIES,
          // Compiled migrations; the server applies any that are new when it starts.
          migrations: [join(process.cwd(), 'dist/migrations/*.js')],
          migrationsRun: true,
          // Creates and alters tables to match the entities on every start. Fine while developing; once the schema
          // is covered by migrations, set DB_SYNCHRONIZE=false on the host so a rename or removal can never drop data.
          synchronize: process.env.DB_SYNCHRONIZE !== 'false',
          logging: false,
        };
      },
    }),
    UsersModule,
    AuthModule,
    VocabularyModule,
    AdminModule,
    CoursesModule,
    SpeakingModule,
    TutorModule,
    MessagingModule,
    PlacementTestModule,
    MediaModule,
    LearningPathsModule,
    NotesModule,
    TodosModule,
    DictationModule,
    FocusModule,
    StudyBoardsModule,
    CompanionModule,
    FarmModule,
    CommunicationModule,
    LibraryModule,
    StudyGroupsModule,
    VideoPracticeModule,
    NewsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
