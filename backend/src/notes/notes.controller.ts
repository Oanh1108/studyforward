import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { NotesService } from './notes.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RateLimit } from '../common/rate-limit.js';
import { cleanItems, readAloud } from './note-audio.js';

@Controller('notes')
export class NotesController {
  // each file spends the shared AI voice quota
  private readonly audioLimit = new RateLimit(8, 10 * 60_000, 'Bạn tạo file hơi nhiều. Nghỉ vài phút rồi thử lại nhé.');

  constructor(private readonly notesService: NotesService) {}

  /** An audio file reading the given English words, for listening later. */
  @UseGuards(JwtAuthGuard)
  @Post('audio')
  async audio(@Request() req: any, @Body() body: { words?: unknown }) {
    const words = cleanItems(body?.words);
    this.audioLimit.take(req.user.id);
    try {
      return { audio: await readAloud(words, process.env.GEMINI_API_KEY) };
    } catch (error) {
      // a file that could not be made spent no voice quota, so it does not count against the learner
      this.audioLimit.refund(req.user.id);
      throw error;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  createNote(@Request() req: any, @Body() body: any) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.notesService.createNote(userId, body);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getMyNotes(@Request() req: any, @Query('search') search?: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.notesService.getMyNotes(userId, search);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  updateNote(@Request() req: any, @Param('id') id: string, @Body('content') content: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.notesService.updateNote(userId, Number(id), content);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  deleteNote(@Request() req: any, @Param('id') id: string) {
    const userId = req.user?.id ?? req.user?.sub;
    return this.notesService.deleteNote(userId, Number(id));
  }
}
