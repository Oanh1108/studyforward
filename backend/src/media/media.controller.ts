import { Controller, Get, Post, Delete, Param, Body, Query, UseGuards, Request, BadRequestException } from '@nestjs/common';
import { MediaService } from './media.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RateLimit } from '../common/rate-limit.js';

@Controller('media')
export class MediaController {
  // each grading spends the shared AI quota: failed ones are given back, but all tries are capped too
  private readonly gradings = new RateLimit(15, 5 * 60_000, 'Bạn chấm hơi nhiều bài liền. Nghỉ vài phút rồi thử lại nhé.');
  private readonly gradingTries = new RateLimit(30, 5 * 60_000, 'Bạn thử chấm quá nhiều lần. Nghỉ vài phút rồi thử lại nhé.');
  // Captions that have to be fetched may be bought from a paid service; stored ones are free and not counted.
  private readonly transcripts = new RateLimit(20, 10 * 60_000, 'Bạn tải nhiều video mới liền quá. Nghỉ vài phút rồi thử lại nhé.');
  private readonly saves = new RateLimit(60, 10 * 60_000, 'Bạn lưu bài quá nhanh. Thử lại sau vài phút nhé.');

  constructor(private readonly mediaService: MediaService) {}

  @UseGuards(JwtAuthGuard)
  @Get('youtube')
  getUserVideos(@Request() req: any, @Query('since') since?: string) {
    const userId = req.user?.id ?? req.user?.sub;
    // Without `since` the answer is the plain list, as before; with it, only what changed (see getUserVideosSince).
    if (since === undefined) return this.mediaService.getUserVideos(userId);
    const from = new Date(since);
    if (Number.isNaN(from.getTime())) throw new BadRequestException('Mốc thời gian không hợp lệ.');
    return this.mediaService.getUserVideosSince(userId, from);
  }

  @UseGuards(JwtAuthGuard)
  @Get('youtube/:id')
  getVideo(@Request() req: any, @Param('id') id: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.mediaService.getVideo(userId, Number(id));
  }

  @UseGuards(JwtAuthGuard)
  @Post('youtube/fetch-transcript')
  fetchTranscript(@Request() req: any, @Body() body: { videoId: string }) {
    if (typeof body.videoId !== 'string' || !/^[\w-]{11}$/.test(body.videoId)) {
      throw new BadRequestException('Mã video YouTube không đúng.');
    }
    return this.mediaService.fetchTranscript(body.videoId, () => this.transcripts.take(req.user.id));
  }

  @UseGuards(JwtAuthGuard)
  @Post('evaluate-summary')
  async evaluateSummary(
    @Request() req: any,
    @Body() body: { transcript: string; summary: string; language?: 'vi' | 'en'; title?: string },
  ) {
    this.gradingTries.take(req.user.id);
    this.gradings.take(req.user.id);
    try {
      return await this.mediaService.evaluateSummary(body);
    } catch (error) {
      this.gradings.refund(req.user.id);
      throw error;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('youtube')
  saveVideoLesson(
    @Request() req: any,
    @Body() body: { youtubeVideoId: string; title: string; transcriptData: string; scoreCorrect?: number; scoreTotal?: number }
  ) {
    const userId = req.user?.id ?? req.user?.sub;
    this.saves.take(userId);
    return this.mediaService.saveVideoLesson(userId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('youtube/:id')
  deleteVideoLesson(@Request() req: any, @Param('id') id: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.mediaService.deleteVideoLesson(userId, Number(id));
  }
}
