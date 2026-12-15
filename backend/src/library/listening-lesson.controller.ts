import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, Query } from '@nestjs/common';
import { courseOf } from '../common/course-language.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { ListeningLessonDto } from './listening-lesson.dto.js';
import { ListeningLessonService } from './listening-lesson.service.js';

/** Any signed-in learner reads the lessons; only an admin changes them. */
@Controller('listening-lessons')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ListeningLessonController {
  constructor(private readonly service: ListeningLessonService) {}

  @Get()
  list(@Query('language') language?: string) {
    return this.service.list(courseOf(language));
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: ListeningLessonDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() body: ListeningLessonDto) {
    return this.service.update(Number(id), body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }
}
