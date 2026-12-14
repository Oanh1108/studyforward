import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Param,
  Put,
  Delete,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { SpeakingService } from './speaking.service.js';
import { RateLimit } from '../common/rate-limit.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { PromptDto, SeedPromptsDto, SessionProgressDto, TranscribeDto } from './speaking.dto.js';

@Controller('speaking')
export class SpeakingController {
  private readonly evaluations = new RateLimit(30, 5 * 60_000, 'Bạn chấm hơi nhiều câu liền. Nghỉ vài phút rồi thử lại nhé.');
  private readonly transcriptions = new RateLimit(30, 5 * 60_000, 'Bạn ghi âm hơi nhiều. Nghỉ vài phút rồi thử lại nhé.');

  private readonly guides = new RateLimit(60, 5 * 60_000, 'Bạn xem gợi ý hơi nhiều. Nghỉ vài phút rồi thử lại nhé.');

  constructor(private readonly speakingService: SpeakingService) {}

  @Get('prompts/:id/guide')
  @UseGuards(JwtAuthGuard)
  getGuide(@Request() req: any, @Param('id') id: string) {
    this.guides.take(req.user.id);
    return this.speakingService.getGuide(id);
  }

  @Get('prompts')
  @UseGuards(JwtAuthGuard)
  async getPrompts(@Query('language') language?: string) {
    return this.speakingService.getPrompts(language || 'en');
  }

  /** Admin: every sentence, hidden ones included. */
  @Get('admin/prompts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminPrompts(@Query('language') language?: string) {
    return this.speakingService.adminPrompts(language || 'en');
  }

  @Post('admin/prompts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  createPrompt(@Body() body: PromptDto) {
    return this.speakingService.createPrompt(body);
  }

  @Put('admin/prompts/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updatePrompt(@Param('id') id: string, @Body() body: PromptDto) {
    return this.speakingService.updatePrompt(id, body);
  }

  @Delete('admin/prompts/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  removePrompt(@Param('id') id: string) {
    return this.speakingService.removePrompt(id);
  }

  @Get('topics')
  @UseGuards(JwtAuthGuard)
  async getTopics(@Query('language') language?: string) {
    return this.speakingService.getTopics(language || 'en');
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async getStats(@Query('language') language?: string) {
    return this.speakingService.getStats(language || 'en');
  }

  @Post('seed')
  @UseGuards(JwtAuthGuard)
  async seedAiPrompts(
    @Body() body: SeedPromptsDto
  ) {
    return this.speakingService.seedAiPrompts(body.topic, body.level, body.language || 'en');
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async getActiveSessions(@Request() req: any) {
    return this.speakingService.getActiveSessions(req.user.id);
  }

  @Post('sessions')
  @UseGuards(JwtAuthGuard)
  async createSession(
    @Request() req: any,
    @Body()
    body: {
      language: string;
      topic: string;
      level: string;
      mode: string;
      requestedCount: number;
    },
  ) {
    return this.speakingService.createSession(
      req.user.id,
      body.language || 'en',
      body.topic,
      body.level,
      body.mode,
      body.requestedCount,
    );
  }

  @Get('sessions/:id')
  @UseGuards(JwtAuthGuard)
  async getSession(@Request() req: any, @Param('id') sessionId: string) {
    return this.speakingService.getSession(req.user.id, sessionId);
  }

  @Delete('sessions/:id')
  @UseGuards(JwtAuthGuard)
  async deleteSession(@Request() req: any, @Param('id') sessionId: string) {
    return this.speakingService.deleteSession(req.user.id, sessionId);
  }

  @Post('evaluate')
  @UseGuards(JwtAuthGuard)
  async evaluateTranscript(
    @Request() req: any,
    @Body()
    body: {
      transcript: string;
      targetSentence: string;
      targetLanguage: string;
      meaningVi: string;
      mode: string;
    },
  ) {
    this.evaluations.take(req.user.id);
    return this.speakingService.evaluateTranscript(
      body.transcript,
      body.targetSentence,
      body.targetLanguage,
      body.meaningVi,
      body.mode,
    );
  }

  @Post('transcribe')
  @UseGuards(JwtAuthGuard)
  async transcribeAudio(
    @Request() req: any,
    @Body() body: TranscribeDto,
  ) {
    this.transcriptions.take(req.user.id);
    return this.speakingService.transcribeAudio(body.audioBase64, body.mimeType, body.language || 'en', body.context);
  }

  @Put('sessions/:id/progress')
  @UseGuards(JwtAuthGuard)
  async updateSessionProgress(
    @Request() req: any,
    @Param('id') sessionId: string,
    @Body() body: SessionProgressDto,
  ) {
    return this.speakingService.updateSessionProgress(req.user.id, sessionId, body.newIndex);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  async getHistory(
    @Request() req: any,
    @Query('language') language?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.speakingService.getHistory(req.user.id, language, sessionId);
  }

  @Post('history')
  @UseGuards(JwtAuthGuard)
  async recordHistory(
    @Request() req: any,
    @Body()
    body: {
      sentence: string;
      score: number;
      fluency: number;
      pronunciation: number;
      feedback: string;
      language?: string;
      sessionId?: string;
      promptId?: string;
    },
  ) {
    const userId = req.user.id;
    return this.speakingService.recordHistory(userId, body);
  }
}
