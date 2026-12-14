import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { FocusModule } from '../focus/focus.module.js';
import { StudyGroup, StudyGroupMember } from './study-group.entity.js';
import { StudyGroupsService } from './study-groups.service.js';
import { StudyGroupsController } from './study-groups.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([StudyGroup, StudyGroupMember, User]), FocusModule],
  providers: [StudyGroupsService],
  controllers: [StudyGroupsController],
})
export class StudyGroupsModule {}
