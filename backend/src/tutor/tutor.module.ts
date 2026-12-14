import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { TutorAttachment, TutorConversation } from './tutor.entity.js';
import { TutorController } from './tutor.controller.js';
import { TutorService } from './tutor.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([TutorConversation, TutorAttachment, User, UserActivityLog])],
  controllers: [TutorController],
  providers: [TutorService],
})
export class TutorModule {}
