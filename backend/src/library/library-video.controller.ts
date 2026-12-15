import { Body, Controller, Delete, Get, Param, Put, UseGuards, Query } from '@nestjs/common';
import { courseOf } from '../common/course-language.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { LibraryVideoDto } from './library-video.dto.js';
import { LibraryVideoService } from './library-video.service.js';

/** Learners read the changes (to build their list); only an admin makes them. */
@Controller('library/videos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LibraryVideoController {
  constructor(private readonly service: LibraryVideoService) {}

  @Get()
  list(@Query('language') language?: string) {
    return this.service.list(courseOf(language));
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  save(@Param('id') id: string, @Body() body: LibraryVideoDto) {
    return this.service.save(id, body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
