import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { DailyGoalGuard } from '../common/daily-goal.guard.js';
import { NewsService } from './news.service.js';

/** Reading for the entertainment corner, so it opens with the rest of it. */
@Controller('news')
@UseGuards(JwtAuthGuard, DailyGoalGuard)
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  async latest() {
    return { articles: await this.news.articles() };
  }
}
