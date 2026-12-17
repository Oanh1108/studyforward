import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { RateLimit } from '../common/rate-limit.js';
import { UserRole } from '../users/user.entity.js';
import { AnnouncementDto, FriendRequestDto, PinDto, ReactionDto, RoomMessageDto, SendMessageDto } from './messaging.dto.js';
import { MessagingService } from './messaging.service.js';

const cursor = (value?: string) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

@Controller('messaging')
@UseGuards(JwtAuthGuard)
export class MessagingController {
  private readonly sends = new RateLimit(60, 60_000, 'Bạn gửi hơi nhanh. Đợi một chút nhé.');
  private readonly reacts = new RateLimit(60, 60_000, 'Bạn thả biểu tượng hơi nhanh. Đợi một chút nhé.');
  private readonly pings = new RateLimit(150, 60_000, 'Chậm lại một chút nhé.');
  private readonly says = new RateLimit(20, 60_000, 'Bạn nhắn hơi nhanh. Đợi một chút nhé.');
  private readonly searches = new RateLimit(60, 60_000, 'Bạn tìm hơi nhanh. Đợi một chút nhé.');
  private readonly invites = new RateLimit(20, 60 * 60_000, 'Bạn đã mời khá nhiều người. Thử lại sau nhé.');

  constructor(private readonly messaging: MessagingService) {}

  @Get()
  overview(@Request() req: any) {
    return this.messaging.overview(req.user.id);
  }

  @Get('people')
  people(@Request() req: any, @Query('q') q?: string) {
    this.searches.take(req.user.id);
    return this.messaging.people(req.user.id, (q ?? '').slice(0, 60));
  }

  @Get('room')
  room(@Request() req: any, @Query('before') before?: string, @Query('after') after?: string, @Query('from') from?: string) {
    return this.messaging.roomMessages(req.user.id, { before: cursor(before), after: cursor(after), from: cursor(from) });
  }

  @Post('room/typing')
  typingInRoom(@Request() req: any) {
    this.pings.take(req.user.id);
    return this.messaging.pingRoom(req.user.id);
  }

  @Post('threads/:userId/typing')
  typingInThread(@Request() req: any, @Param('userId', ParseIntPipe) userId: number) {
    this.pings.take(req.user.id);
    return this.messaging.pingThread(req.user.id, userId);
  }

  @Post('room/:id/react')
  react(@Request() req: any, @Param('id', ParseIntPipe) id: number, @Body() body: ReactionDto) {
    this.reacts.take(req.user.id);
    return this.messaging.react(req.user.id, id, body.emoji);
  }

  @Post('room')
  say(@Request() req: any, @Body() body: RoomMessageDto) {
    this.says.take(req.user.id);
    return this.messaging.say(req.user.id, body);
  }

  @Get('counts')
  counts(@Request() req: any) {
    return this.messaging.counts(req.user.id);
  }

  @Post('friends')
  requestFriend(@Request() req: any, @Body() body: FriendRequestDto) {
    this.invites.take(req.user.id);
    return this.messaging.requestFriend(req.user.id, body.email);
  }

  @Post('friends/:userId')
  requestFriendById(@Request() req: any, @Param('userId', ParseIntPipe) userId: number) {
    this.invites.take(req.user.id);
    return this.messaging.requestFriendById(req.user.id, userId);
  }

  @Post('requests/:id/accept')
  accept(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.messaging.accept(req.user.id, id);
  }

  @Delete('requests/:id')
  decline(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.messaging.decline(req.user.id, id);
  }

  @Delete('friends/:userId')
  unfriend(@Request() req: any, @Param('userId', ParseIntPipe) userId: number) {
    return this.messaging.unfriend(req.user.id, userId);
  }

  @Get('threads/:userId')
  thread(@Request() req: any, @Param('userId', ParseIntPipe) userId: number, @Query('before') before?: string, @Query('after') after?: string) {
    return this.messaging.thread(req.user.id, userId, { before: cursor(before), after: cursor(after) });
  }

  @Post('threads/:userId')
  send(@Request() req: any, @Param('userId', ParseIntPipe) userId: number, @Body() body: SendMessageDto) {
    this.sends.take(req.user.id);
    return this.messaging.send(req.user.id, userId, body);
  }

  @Get('files/:id')
  file(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.messaging.file(req.user.id, id);
  }

  @Post('messages/:id/report')
  report(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.messaging.report(req.user.id, id);
  }
}

@Controller('messaging/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class MessagingAdminController {
  private readonly announcements = new RateLimit(5, 60 * 60_000, 'Đã gửi nhiều thông báo trong một giờ. Thử lại sau.');

  constructor(private readonly messaging: MessagingService) {}

  @Post('room/pin')
  pin(@Request() req: any, @Body() body: PinDto) {
    return this.messaging.pin(req.user.id, body.text);
  }

  @Delete('room/pin')
  unpin() {
    return this.messaging.unpin();
  }

  @Delete('room/:id')
  removeFromRoom(@Param('id', ParseIntPipe) id: number) {
    return this.messaging.removeRoomMessage(id);
  }

  @Get('reports')
  reports() {
    return this.messaging.reports();
  }

  @Delete('reports/:id')
  dismiss(@Param('id', ParseIntPipe) id: number) {
    return this.messaging.dismissReport(id);
  }

  @Post('announcements')
  announce(@Request() req: any, @Body() body: AnnouncementDto) {
    this.announcements.take(req.user.id);
    return this.messaging.announce(req.user.id, body.text);
  }
}
