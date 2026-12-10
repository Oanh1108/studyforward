import { Controller, Get, Post, Body, Query, UseGuards, Request } from '@nestjs/common';
import { FocusService } from './focus.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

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

  @UseGuards(JwtAuthGuard)
  @Get('cabin')
  getCabin(@Request() req: any, @Query('mode') mode?: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.service.getCabin(userId, mode);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cabin/board')
  boardCabin(@Request() req: any, @Body() body: any) {
    const user = {
      id: req.user?.id ?? req.user?.sub,
      name: req.user?.name,
      avatar: req.user?.avatar,
    };
    return this.service.boardCabin(user, body);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cabin/leave')
  leaveCabin(@Request() req: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.service.leaveCabin(userId);
  }
}
