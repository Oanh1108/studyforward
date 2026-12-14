import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lesson } from './lesson.entity.js';
import { UserLessonProgress } from './user-lesson-progress.entity.js';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { CoursesService } from './courses.service.js';
import { CoursesController } from './courses.controller.js';
import { CoursePlaylistAccess, CourseVideo, CourseVideoProgress, CourseVideoWatch } from './course-video.entity.js';
import { CourseVideoController } from './course-video.controller.js';
import { CourseVideoService } from './course-video.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Lesson,
      UserLessonProgress,
      User,
      UserActivityLog,
      CourseVideo,
      CourseVideoWatch,
      CourseVideoProgress,
      CoursePlaylistAccess,
    ]),
  ],
  controllers: [CoursesController, CourseVideoController],
  providers: [CoursesService, CourseVideoService],
  exports: [CoursesService],
})
export class CoursesModule {}
