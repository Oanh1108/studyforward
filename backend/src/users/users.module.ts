import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { User } from './user.entity.js';
import { UserPresence } from './user-presence.entity.js';
import { PresenceService } from './presence.service.js';
import { LeaderboardService } from './leaderboard.service.js';
import { UserActivityLog } from './user-activity-log.entity.js';
import { CustomVocabulary } from '../vocabulary/custom-vocabulary.entity.js';
import { UserVocabulary } from '../vocabulary/user-vocabulary.entity.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserActivityLog,
      UserPresence,
      CustomVocabulary,
      UserVocabulary,
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService, PresenceService, LeaderboardService],
  exports: [UsersService, PresenceService],
})
export class UsersModule {}
