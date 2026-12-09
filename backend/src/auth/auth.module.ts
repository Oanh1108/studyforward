import { Module, Global } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { GoogleStrategy } from './google.strategy.js';
import { UsersModule } from '../users/users.module.js';
import { jwtSecret } from './jwt-secret.js';
import { PasswordResetToken } from './password-reset-token.entity.js';

@Global()
@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([PasswordResetToken]),
    // read when the module starts, after ConfigModule has loaded .env: the same moment as the key that checks tokens
    JwtModule.registerAsync({
      useFactory: () => ({ secret: jwtSecret(), signOptions: { expiresIn: '7d' } }),
    }),
  ],
  providers: [AuthService, JwtAuthGuard, RolesGuard, GoogleStrategy],
  controllers: [AuthController],
  exports: [JwtModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
