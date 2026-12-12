import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ListeningLesson } from './listening-lesson.entity.js';
import { LibraryVideo } from './library-video.entity.js';
import { LibraryVideoController } from './library-video.controller.js';
import { LibraryVideoService } from './library-video.service.js';
import { ListeningLessonController } from './listening-lesson.controller.js';
import { ListeningLessonService } from './listening-lesson.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ListeningLesson, LibraryVideo])],
  controllers: [ListeningLessonController, LibraryVideoController],
  providers: [ListeningLessonService, LibraryVideoService],
})
export class LibraryModule {}
