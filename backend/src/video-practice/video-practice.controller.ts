import { Body, Controller, Get, Param, Put, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { DailyGoalGuard } from '../common/daily-goal.guard.js';
import { VideoPracticeService } from './video-practice.service.js';
import { SaveMarksDto } from './video-practice.dto.js';

/** The signed-in account's own marks; there is no way to name another account's. */
@Controller('video-practice')
@UseGuards(JwtAuthGuard, DailyGoalGuard)
export class VideoPracticeController {
  constructor(private readonly service: VideoPracticeService) {}

  @Get(':videoId')
  get(@Request() req: any, @Param('videoId') videoId: string) {
    return this.service.get(req.user?.id ?? req.user?.sub, videoId);
  }

  @Put(':videoId')
  save(@Request() req: any, @Param('videoId') videoId: string, @Body() body: SaveMarksDto) {
    return this.service.save(req.user?.id ?? req.user?.sub, videoId, body);
  }
}
