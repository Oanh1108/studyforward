import { Module } from '@nestjs/common';
import { CompanionModule } from '../companion/companion.module.js';
import { FarmController } from './farm.controller.js';
import { FarmService } from './farm.service.js';

@Module({
  imports: [CompanionModule],
  providers: [FarmService],
  controllers: [FarmController],
})
export class FarmModule {}
