import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Companion, CompanionItem } from './companion.entity.js';
import { CompanionService } from './companion.service.js';
import { CompanionController } from './companion.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Companion, CompanionItem])],
  providers: [CompanionService],
  controllers: [CompanionController],
  exports: [CompanionService],
})
export class CompanionModule {}
