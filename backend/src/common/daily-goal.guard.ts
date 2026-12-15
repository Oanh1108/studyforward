import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';

/** The entertainment corner opens once today's study goal is done. Goes after JwtAuthGuard; admins always pass. */
@Injectable()
export class DailyGoalGuard implements CanActivate {
  constructor(private readonly users: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest();
    if (user?.role === UserRole.ADMIN) return true;
    if (user && (await this.users.reachedDailyGoal(user.id ?? user.sub))) return true;
    throw new ForbiddenException('Học đủ mục tiêu hôm nay rồi mới mở được góc giải trí.');
  }
}
