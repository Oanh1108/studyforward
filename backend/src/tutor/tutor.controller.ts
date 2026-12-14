import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Request, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RateLimit } from '../common/rate-limit.js';
import { TutorService, type TutorEvent } from './tutor.service.js';
import { TutorChatDto, TutorRenameDto } from './tutor.dto.js';

@Controller('tutor')
@UseGuards(JwtAuthGuard)
export class TutorController {
  private readonly burst = new RateLimit(30, 5 * 60_000, 'Bạn gửi hơi nhanh. Nghỉ vài phút rồi nói tiếp nhé.');
  private readonly daily = new RateLimit(300, 24 * 60 * 60_000, 'Bạn đã dùng hết lượt trò chuyện hôm nay.');

  constructor(private readonly tutor: TutorService) {}

  @Get('conversations')
  list(@Request() req: any) {
    return this.tutor.list(req.user.id);
  }

  @Get('conversations/:id')
  get(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.tutor.get(req.user.id, id);
  }

  @Patch('conversations/:id')
  rename(@Request() req: any, @Param('id', ParseUUIDPipe) id: string, @Body() body: TutorRenameDto) {
    return this.tutor.rename(req.user.id, id, body.title);
  }

  @Delete('conversations/:id')
  remove(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.tutor.remove(req.user.id, id);
  }

  @Get('attachments/:id')
  file(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    return this.tutor.file(req.user.id, id);
  }

  /** One turn of a chat, answered as a stream of JSON lines. Closing the request stops the answer. */
  @Post('chat')
  async chat(@Request() req: any, @Body() body: TutorChatDto, @Res() res: Response) {
    this.burst.take(req.user.id);
    this.daily.take(req.user.id);
    const stop = new AbortController();
    res.on('close', () => stop.abort());
    const turn = await this.tutor.prepare(req.user.id, body);

    res.status(200);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    const emit = (event: TutorEvent) => {
      if (!res.destroyed && !res.writableEnded) res.write(JSON.stringify(event) + '\n');
    };
    try {
      await this.tutor.answer(req.user.id, turn, stop.signal, emit);
    } catch {
      emit({ type: 'error', message: 'Chưa lưu được cuộc trò chuyện. Bạn thử lại nhé.' });
    }
    res.end();
  }
}
