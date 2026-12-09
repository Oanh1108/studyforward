import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UsersService, UpdateUserProfileDto } from './users.service.js';
import { PresenceService } from './presence.service.js';
import { LeaderboardService } from './leaderboard.service.js';
import { RateLimit } from '../common/rate-limit.js';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly presenceService: PresenceService,
    private readonly leaderboardService: LeaderboardService,
  ) {}

  /** The study race: names, avatars and points of learners who have not opted out. */
  @Get('leaderboard')
  @UseGuards(JwtAuthGuard)
  async leaderboard(@Request() req: any, @Query('period') period?: string) {
    return this.leaderboardService.board(req.user.id, period === 'month' || period === 'all' ? period : 'week');
  }

  @Put('me/leaderboard')
  @UseGuards(JwtAuthGuard)
  async setLeaderboardVisibility(@Request() req: any, @Body() body: { hidden?: boolean }) {
    return this.leaderboardService.setHidden(req.user.id, body?.hidden === true);
  }

  /** The open app checks in. Only an admin is told how many people are around. */
  @Post('me/presence')
  @UseGuards(JwtAuthGuard)
  async checkIn(@Request() req: any, @Body() body: { studying?: boolean }) {
    this.presenceLimit.take(req.user.id);
    const studying = body?.studying === true;
    if (req.user.role === 'admin') return this.presenceService.checkIn(req.user.id, studying);
    await this.presenceService.touch(req.user.id, studying);
    return {};
  }

  @Get('me/stats')
  @UseGuards(JwtAuthGuard)
  async getMyStats(@Request() req: any, @Query('language') language?: string) {
    const userId = req.user.id;
    return this.usersService.getUserStats(userId, language);
  }

  @Put('me/profile')
  @UseGuards(JwtAuthGuard)
  async updateMyProfile(@Request() req: any, @Body() dto: UpdateUserProfileDto) {
    const userId = req.user.id;
    return this.usersService.updateProfile(userId, dto);
  }

  @Get('me/activity-history')
  @UseGuards(JwtAuthGuard)
  async getActivityHistory(@Request() req: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.usersService.getActivityHistory(userId);
  }

  private readonly activityLimit = new RateLimit(3, 60_000);
  /** The app reports once a minute per open tab; this only stops somebody hammering the table. */
  private readonly presenceLimit = new RateLimit(20, 60_000, 'Báo trạng thái quá nhiều lần. Thử lại sau ít phút.');

  @Post('me/activity')
  @UseGuards(JwtAuthGuard)
  async logActivity(
    @Request() req: any,
    @Body() body: { minutes: number; xp?: number; wordsCount?: number },
  ) {
    const userId = req.user.id;
    // The browser reports a minute or so at a time. Anything larger, or far more often, is not studying.
    this.activityLimit.take(userId);
    const upTo = (value: unknown, max: number) => Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
    return this.usersService.logActivity(userId, upTo(body?.minutes, 2), upTo(body?.xp, 5), 0);
  }
}
