import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { courseOf } from '../common/course-language.js';
import { CourseVideoService } from './course-video.service.js';
import { BulkPlaylistAccessDto, CourseVideoDto, PlaylistAccessDto, ProgressDto, WatchedDto } from './course-video.dto.js';

/** A learner watches the playlists granted to them; only an admin changes videos and grants. */
@Controller('course-videos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CourseVideoController {
  constructor(private readonly service: CourseVideoService) {}

  @Get()
  list(@Request() req: any, @Query('language') language?: string) {
    return this.service.list(req.user?.id ?? req.user?.sub, req.user?.role === UserRole.ADMIN, courseOf(language));
  }

  @Get('access')
  @Roles(UserRole.ADMIN)
  playlistAccess(@Query('testName') testName: string) {
    return this.service.playlistAccess(testName);
  }

  @Put('access')
  @Roles(UserRole.ADMIN)
  setPlaylistAccess(@Body() body: PlaylistAccessDto) {
    return this.service.setPlaylistAccess(body.testName, body.userId, body.allowed);
  }

  @Put('access/bulk')
  @Roles(UserRole.ADMIN)
  setPlaylistAccessMany(@Body() body: BulkPlaylistAccessDto) {
    return this.service.setPlaylistAccessMany(body.testNames, body.userId, body.allowed);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() body: CourseVideoDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() body: CourseVideoDto) {
    return this.service.update(Number(id), body);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(Number(id));
  }

  @Post(':id/progress')
  saveProgress(@Request() req: any, @Param('id') id: string, @Body() body: ProgressDto) {
    return this.service.saveProgress(req.user?.id ?? req.user?.sub, Number(id), body, req.user?.role === UserRole.ADMIN);
  }

  @Post(':id/watched')
  setWatched(@Request() req: any, @Param('id') id: string, @Body() body: WatchedDto) {
    return this.service.setWatched(req.user?.id ?? req.user?.sub, Number(id), body.watched, req.user?.role === UserRole.ADMIN);
  }
}
