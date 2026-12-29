import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
  Res,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { imageType, removeStoredImage, storeImage, type ImageFolder } from '../common/image-store.js';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { CurrentLanguageDto } from './dto/current-language.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AuthGuard } from '@nestjs/passport';
import { GoogleAuthExceptionFilter } from './google-auth.filter.js';
import { UseFilters } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AUTH_COOKIE, authCookieOptions, cookieOnly } from './cookie.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Password and account routes: a person needs a few tries, a guessing script needs thousands. */
// AUTH_RATE_LIMIT raises the limit for automated tests; leave it unset in production.
const STRICT = { default: { limit: Number(process.env.AUTH_RATE_LIMIT) || 10, ttl: 60_000 } };

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const WRONG_TYPE = 'Chỉ chấp nhận ảnh định dạng JPG, PNG, WebP hoặc GIF.';

const imageFileFilter = (_req: any, file: Express.Multer.File, cb: any) => {
  if (!ALLOWED_MIME.includes(file.mimetype)) {
    return cb(new BadRequestException(WRONG_TYPE), false);
  }
  cb(null, true);
};

const imageUpload = {
  storage: memoryStorage(),
  fileFilter: imageFileFilter,
  limits: { fileSize: MAX_SIZE_BYTES },
};

  @Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private usersService: UsersService,
  ) {}

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth(@Request() req: any) {
    // Initiates the Google OAuth flow
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @UseFilters(GoogleAuthExceptionFilter)
  async googleAuthRedirect(@Request() req: any, @Res() res: Response) {
    // Successful authentication, redirect to frontend with token
    const result = this.authService.generateGoogleToken(req.user);
    
    res.cookie(AUTH_COOKIE, result.accessToken, authCookieOptions(30 * DAY_MS));

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    // With cookie-only sign-in the token never travels in an address (history, logs, referrers).
    const tokenPart = cookieOnly() ? '' : `&token=${result.accessToken}`;
    res.redirect(`${frontendUrl}/dashboard?login_success=true${tokenPart}`);
  }

  // POST /api/auth/register
  @Throttle(STRICT)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);

    res.cookie(AUTH_COOKIE, result.accessToken, authCookieOptions(DAY_MS));

    return cookieOnly() ? { ...result, accessToken: undefined } : result;
  }

  // POST /api/auth/login
  @Throttle(STRICT)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);

    // 30 days with "remember me"; otherwise a session cookie, which ends when the browser closes.
    res.cookie(AUTH_COOKIE, result.accessToken, authCookieOptions(dto.rememberMe ? 30 * DAY_MS : undefined));

    return cookieOnly() ? { ...result, accessToken: undefined } : result;
  }

  // POST /api/auth/logout
  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, authCookieOptions());
    return this.authService.logout();
  }

  // POST /api/auth/session (authenticated by the Authorization header)
  // Moves a sign-in that an older version of the app kept in the browser's storage into the cookie.
  @UseGuards(JwtAuthGuard)
  @Post('session')
  startSession(@Request() req: any, @Res({ passthrough: true }) res: Response) {
    const header: string | undefined = req.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new BadRequestException('Thiếu mã đăng nhập.');
    res.cookie(AUTH_COOKIE, token, authCookieOptions(7 * DAY_MS));
    return {};
  }

  // GET /api/auth/me
  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMe(@Request() req: any) {
    return req.user;
  }

  // PATCH /api/auth/current-language
  @UseGuards(JwtAuthGuard)
  @Patch('current-language')
  async updateCurrentLanguage(
    @Request() req: any,
    @Body() body: CurrentLanguageDto,
  ) {
    const updated = await this.usersService.updateCurrentLanguage(req.user.id, body.language);
    const { password: _, ...safeUser } = updated;
    return safeUser;
  }

  // POST /api/auth/forgot-password
  @Throttle(STRICT)
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  // POST /api/auth/reset-password
  @Throttle(STRICT)
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  // POST /api/auth/change-password (authenticated)
  @UseGuards(JwtAuthGuard)
  @Throttle(STRICT)
  @Post('change-password')
  async changePassword(
    @Request() req: any,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.changePassword(req.user.id, dto);
    // the old token no longer works: this device carries on with the new one
    if (result.accessToken) res.cookie(AUTH_COOKIE, result.accessToken, authCookieOptions(7 * DAY_MS));
    return cookieOnly() ? { ...result, accessToken: undefined } : result;
  }

  // POST /api/auth/upload/avatar
  @UseGuards(JwtAuthGuard)
  @Post('upload/avatar')
  @UseInterceptors(FileInterceptor('file', imageUpload))
  async uploadAvatar(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return { avatarUrl: await this.replaceImage(req.user.id, 'avatars', 'avatar', file) };
  }

  // POST /api/auth/upload/cover
  @UseGuards(JwtAuthGuard)
  @Post('upload/cover')
  @UseInterceptors(FileInterceptor('file', imageUpload))
  async uploadCover(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return { coverUrl: await this.replaceImage(req.user.id, 'covers', 'coverImage', file) };
  }

  private async replaceImage(
    userId: number,
    folder: ImageFolder,
    field: 'avatar' | 'coverImage',
    file: Express.Multer.File | undefined,
  ): Promise<string> {
    if (!file) throw new BadRequestException('Vui lòng chọn file ảnh.');
    const type = imageType(file.buffer);
    if (!type) throw new BadRequestException(WRONG_TYPE);

    const previous = (await this.usersService.findById(userId))?.[field];
    const url = await storeImage(folder, userId, file.buffer, type);
    await this.usersService.updateProfile(userId, { [field]: url });
    await removeStoredImage(previous, folder, userId);
    return url;
  }
}
