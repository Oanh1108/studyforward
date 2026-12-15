import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { NewsController } from './news.controller.js';
import { NewsService } from './news.service.js';

@Module({
  imports: [UsersModule],
  providers: [NewsService],
  controllers: [NewsController],
})
export class NewsModule {}
