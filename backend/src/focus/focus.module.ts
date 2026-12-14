import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FocusSession } from './focus.entity.js';
import { FocusService } from './focus.service.js';
import { FocusController } from './focus.controller.js';
import { StudyGroup, StudyGroupMember } from '../study-groups/study-group.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([FocusSession, StudyGroup, StudyGroupMember])],
  providers: [FocusService],
  controllers: [FocusController],
  exports: [FocusService],
})
export class FocusModule {}
