import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { MessagingAdminController, MessagingController } from './messaging.controller.js';
import { CommunityMessage, CommunityReaction, DirectMessage, Friendship, MessageFile } from './messaging.entity.js';
import { MessagingService } from './messaging.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Friendship, DirectMessage, MessageFile, CommunityMessage, CommunityReaction, User])],
  controllers: [MessagingController, MessagingAdminController],
  providers: [MessagingService],
})
export class MessagingModule {}
