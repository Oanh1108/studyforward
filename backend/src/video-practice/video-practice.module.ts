import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VideoPractice } from './video-practice.entity.js';
import { VideoPracticeService } from './video-practice.service.js';
import { VideoPracticeController } from './video-practice.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([VideoPractice])],
  providers: [VideoPracticeService],
  controllers: [VideoPracticeController],
})
export class VideoPracticeModule {}
