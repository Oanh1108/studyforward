import { Controller, Get, Post, Body, Query, UseGuards, Request, Param, ParseIntPipe } from '@nestjs/common';
import { FocusService } from './focus.service.js';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';

@Controller('focus')
export class FocusController {
  constructor(private readonly service: FocusService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  createSession(@Request() req: any, @Body() body: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.service.createSession(userId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('history')
  getHistory(@Request() req: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.service.getHistory(userId);
  }

  // a still every 2 seconds from each learner, and several of them may share one address (a classroom)
  @Throttle({ default: { ttl: 60_000, limit: 1500 } })
  @UseGuards(JwtAuthGuard)
  @Post('camera')
  putFrame(@Request() req: any, @Body() body: any) {
    return this.service.putFrame(req.user?.id ?? req.user?.sub, body?.frame);
  }

  @UseGuards(JwtAuthGuard)
  @Post('camera/off')
  removeFrame(@Request() req: any) {
    return this.service.removeFrame(req.user?.id ?? req.user?.sub);
  }

  @Throttle({ default: { ttl: 60_000, limit: 1500 } })
  @UseGuards(JwtAuthGuard)
  @Get('cameras')
  async getFrames(@Request() req: any, @Query('group') group?: string) {
    const userId = req.user?.id ?? req.user?.sub;
    const id = Number(group);
    // only a member of the group, studying in it, is shown its pictures
    if (group && (await this.service.scopeOf(userId)) !== id) return [];
    return this.service.getFrames(req.user?.role === UserRole.ADMIN, Date.now(), group ? id : null);
  }

  @UseGuards(JwtAuthGuard)
  @Post('camera/:userId/report')
  reportCamera(@Request() req: any, @Param('userId', ParseIntPipe) target: number) {
    return this.service.reportCamera(req.user?.id ?? req.user?.sub, target);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('camera/:userId/block')
  blockCamera(@Param('userId', ParseIntPipe) target: number) {
    return this.service.blockCamera(target);
  }

  @UseGuards(JwtAuthGuard)
  @Get('today')
  getToday(@Query('since') since?: string) {
    return this.service.getToday(since);
  }

  @UseGuards(JwtAuthGuard)
  @Get('cabin')
  async getCabin(@Request() req: any, @Query('mode') mode?: string) {
    const userId = req.user?.id ?? req.user?.sub;
    // a place shows who the learner studies with; the room page (no mode) is the public one
    const scope = mode ? await this.service.scopeOf(userId) : null;
    return this.service.getCabin(userId, mode, Date.now(), scope);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cabin/board')
  async boardCabin(@Request() req: any, @Body() body: any) {
    const user = {
      id: req.user?.id ?? req.user?.sub,
      name: req.user?.name,
      avatar: req.user?.avatar,
    };
    return this.service.boardCabin(user, body, Date.now(), await this.service.scopeOf(user.id));
  }

  @UseGuards(JwtAuthGuard)
  @Post('cabin/leave')
  leaveCabin(@Request() req: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.service.leaveCabin(userId);
  }
}
