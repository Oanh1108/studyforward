import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { CommunicationController } from './communication.controller.js';
import { CommunicationService } from './communication.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserActivityLog])],
  controllers: [CommunicationController],
  providers: [CommunicationService],
  exports: [CommunicationService],
})
export class CommunicationModule {}
