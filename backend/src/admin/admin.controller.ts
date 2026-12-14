import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  ParseIntPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { PresenceService } from '../users/presence.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { CourseType } from '../vocabulary/vocabulary.entity.js';
import {
  ChangeUserRoleDto,
  CreateCurriculumWordDto,
  SetUserLockDto,
  UpdateCurriculumWordDto,
} from './dto/admin.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(
    private adminService: AdminService,
    private presenceService: PresenceService,
  ) {}

  // 1. Overview Stats (Aggregate level only)
  @Get('stats')
  getStats() {
    return this.adminService.getOverviewStats();
  }

  // Who is online right now and who has left, with how long each stayed
  @Get('presence')
  getPresence() {
    return this.presenceService.roster();
  }

  // Who has studied, and for how long
  @Get('study')
  getStudyReport(
    @Query('since') since?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getStudyReport({ since, search, page: Number(page), limit: Number(limit) });
  }

  // 2. User Management
  @Get('users')
  getUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getUsers({
      search,
      role,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
    });
  }

  @Patch('users/:id/lock')
  setUserLock(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SetUserLockDto,
  ) {
    return this.adminService.setUserLockStatus(req.user, id, body.isLocked);
  }

  @Patch('users/:id/role')
  setUserRole(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ChangeUserRoleDto,
  ) {
    return this.adminService.changeUserRole(req.user, id, body.role);
  }

  @Delete('users/:id')
  deleteUser(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.deleteUser(req.user, id);
  }

  // 3. Shared Curriculum Vocab Management
  @Get('curriculum-vocab')
  getCurriculumVocab(
    @Query('search') search?: string,
    @Query('topic') topic?: string,
    @Query('course') course?: CourseType,
    @Query('language') language?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getCurriculumWords({
      search,
      topic,
      course,
      language,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
  }

  @Post('curriculum-vocab')
  createCurriculumWord(
    @Request() req: any,
    @Body() body: CreateCurriculumWordDto,
  ) {
    return this.adminService.createCurriculumWord(req.user, body);
  }

  @Patch('curriculum-vocab/:id')
  updateCurriculumWord(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateCurriculumWordDto,
  ) {
    return this.adminService.updateCurriculumWord(req.user, id, body);
  }

  @Delete('curriculum-vocab/:id')
  deleteCurriculumWord(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adminService.deleteCurriculumWord(req.user, id);
  }

  // 4. Audit Logs
  @Get('logs')
  getAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.getAuditLogs({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Delete('logs')
  clearAuditLogs(@Request() req: any) {
    return this.adminService.clearAuditLogs(req.user);
  }

  // 5. Site & 2027 Holiday Theme Management
  @Get('site-theme')
  getSiteTheme() {
    return this.adminService.getSiteTheme();
  }

  @Patch('site-theme')
  updateSiteTheme(
    @Request() req: any,
    @Body() body: { mode?: string; musicEnabled?: boolean; customGreeting?: string; music?: unknown },
  ) {
    return this.adminService.updateSiteTheme(req.user, body);
  }

  /** Looks a YouTube link up before it is added to a holiday playlist. */
  @Get('youtube-info')
  lookupYoutube(@Query('url') url?: string) {
    return this.adminService.lookupYoutubeVideo(url ?? '');
  }
}
