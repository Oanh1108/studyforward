import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { StudyGroupsService } from './study-groups.service.js';

const uid = (req: any): number => req.user?.id ?? req.user?.sub;

@UseGuards(JwtAuthGuard)
@Controller('study-groups')
export class StudyGroupsController {
  constructor(private readonly service: StudyGroupsService) {}

  @Get()
  list(@Request() req: any) {
    return this.service.list(uid(req));
  }

  @Post()
  create(@Request() req: any, @Body() body: any) {
    return this.service.create(uid(req), body);
  }

  @Get('code/:code')
  preview(@Request() req: any, @Param('code') code: string) {
    return this.service.preview(uid(req), code);
  }

  @Post('code/:code/join')
  join(@Request() req: any, @Param('code') code: string) {
    return this.service.join(uid(req), code);
  }

  @Post('study/off')
  studyPublic(@Request() req: any) {
    return this.service.studyIn(uid(req), null);
  }

  @Get(':id')
  detail(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.detail(uid(req), id);
  }

  @Patch(':id')
  update(@Request() req: any, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.update(uid(req), id, body);
  }

  @Post(':id/end')
  end(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.end(uid(req), id);
  }

  // slow enough that the invite box cannot be used to try out addresses
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post(':id/invite')
  invite(@Request() req: any, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.invite(uid(req), id, body?.email);
  }

  @Post(':id/members/:userId/approve')
  approve(@Request() req: any, @Param('id', ParseIntPipe) id: number, @Param('userId', ParseIntPipe) target: number) {
    return this.service.approve(uid(req), id, target);
  }

  @Post(':id/members/:userId/remove')
  remove(@Request() req: any, @Param('id', ParseIntPipe) id: number, @Param('userId', ParseIntPipe) target: number) {
    return this.service.remove(uid(req), id, target);
  }

  @Post(':id/leave')
  leave(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.leave(uid(req), id);
  }

  @Post(':id/study')
  study(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.studyIn(uid(req), id);
  }

  @Post(':id/call-token')
  callToken(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.service.callPass(uid(req), req.user?.name ?? '', id);
  }
}
