import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { jwtSecret } from './jwt-secret.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: any) => {
          if (req?.cookies?.accessToken) {
            return req.cookies.accessToken;
          }
          if (req?.headers?.cookie) {
            const match = req.headers.cookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
            return match ? decodeURIComponent(match[1]) : null;
          }
          return null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: jwtSecret(),
    });
  }

  async validate(payload: { sub: number; email: string; tv?: number }) {
    const user = await this.usersService.findById(payload.sub);
    if (!user) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn hoặc không hợp lệ');
    if (user.isLocked) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.');
    }
    // a password change raised the version: tokens signed before it are no longer accepted
    if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn hoặc không hợp lệ');
    }
    const { password: _, tokenVersion: __, ...result } = user;
    return result;
  }
}
