import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { CommunicationController } from './communication.controller.js';
import { CommunicationScenario } from './communication-scenario.entity.js';
import { CommunicationScenarioController } from './communication-scenario.controller.js';
import { CommunicationScenarioService } from './communication-scenario.service.js';
import { CommunicationService } from './communication.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserActivityLog, CommunicationScenario])],
  controllers: [CommunicationController, CommunicationScenarioController],
  providers: [CommunicationService, CommunicationScenarioService],
  exports: [CommunicationService],
})
export class CommunicationModule {}
