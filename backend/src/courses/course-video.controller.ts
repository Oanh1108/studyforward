import { Body, Controller, Delete, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { CourseVideoService } from './course-video.service.js';
import { CourseVideoDto, WatchedDto } from './course-video.dto.js';

/** Every learner can watch; only an admin can change the list. */
@Controller('course-videos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CourseVideoController {
  constructor(private readonly service: CourseVideoService) {}

  @Get()
  list(@Request() req: any) {
    return this.service.list(req.user?.id ?? req.user?.sub);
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

  @Post(':id/watched')
  setWatched(@Request() req: any, @Param('id') id: string, @Body() body: WatchedDto) {
    return this.service.setWatched(req.user?.id ?? req.user?.sub, Number(id), body.watched);
  }
}
