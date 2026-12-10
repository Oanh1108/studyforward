import { Body, Controller, Get, Post, Request, UseGuards } from '@nestjs/common';
import { DictationService } from './dictation.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RateLimit } from '../common/rate-limit.js';
import { ImportProgressDto, RecordScoreDto } from './dictation.dto.js';

@Controller('dictation/progress')
@UseGuards(JwtAuthGuard)
export class DictationController {
  // one record per finished item, one import per visit to the page: far above what practising needs
  private readonly records = new RateLimit(90, 60_000, 'Bạn lưu tiến độ quá nhanh. Thử lại sau một phút nhé.');
  private readonly imports = new RateLimit(20, 60_000, 'Bạn đồng bộ quá nhiều lần. Thử lại sau một phút nhé.');

  constructor(private readonly service: DictationService) {}

  @Get()
  getMine(@Request() req: any) {
    return this.service.getMine(req.user?.id ?? req.user?.sub);
  }

  @Post('record')
  record(@Request() req: any, @Body() body: RecordScoreDto) {
    this.records.take(req.user.id);
    return this.service.record(req.user?.id ?? req.user?.sub, body?.itemKey, body?.score);
  }

  @Post('import')
  importMany(@Request() req: any, @Body() body: ImportProgressDto) {
    this.imports.take(req.user.id);
    return this.service.importMany(req.user?.id ?? req.user?.sub, body?.items);
  }
}
