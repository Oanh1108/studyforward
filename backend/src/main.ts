import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import * as express from 'express';
import helmet from 'helmet';
import { allowedOrigins, csrfBlocked, originsConfigured } from './common/origins.js';
import { AppModule } from './app.module.js';
import { DataSource } from 'typeorm';
import { seedDefaultAdmin, seedDefaultUser, seedVocabulary } from './database/seed.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Behind a hosting proxy the caller's address is in X-Forwarded-For; without this every visitor looks like the proxy.
  app.set('trust proxy', 1);
  // The API is called from another origin and serves uploaded images to it, so images must be embeddable.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // Most requests are small. Only the routes that carry recorded audio or whole word lists may be big.
  const LARGE_BODY = /^\/api\/(speaking\/transcribe|vocabulary\/.*(bulk|batch))/;
  // A drawing with a few pasted pictures is bigger than an ordinary request.
  const BOARD_BODY = /^\/api\/study-boards\/[^/]+\/data$/;
  // Pictures and documents sent to the AI tutor.
  const TUTOR_BODY = /^\/api\/tutor\/chat$/;
  // a message may carry one file of up to 8 MB
  const MESSAGE_BODY = /^\/api\/messaging\/threads\/\d+$/;
  const boardJson = express.json({ limit: '15mb' });
  const smallJson = express.json({ limit: '2mb' });
  const largeJson = express.json({ limit: '50mb' });
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => (LARGE_BODY.test(req.path) ? largeJson : BOARD_BODY.test(req.path) || TUTOR_BODY.test(req.path) || MESSAGE_BODY.test(req.path) ? boardJson : smallJson)(req, res, next));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  // Only the site's own addresses may call the API from a browser (FRONTEND_URL, ALLOWED_ORIGINS, localhost in development).
  const origins = allowedOrigins();
  if (!originsConfigured()) console.warn('[security] FRONTEND_URL (or ALLOWED_ORIGINS) is not set: every website may call this API from a browser. Set it.');
  app.enableCors({
    origin: originsConfigured() ? (origin, done) => done(null, !origin || origins.includes(origin.replace(/\/+$/, ''))) : true,
    credentials: true,
  });
  // A change made with only the login cookie must come from the site itself (see csrfBlocked).
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) =>
    csrfBlocked(req) ? res.status(403).json({ statusCode: 403, message: 'Yêu cầu không đến từ trang web hợp lệ.' }) : next());
  app.setGlobalPrefix('api');

  // Serve uploaded files as static assets
  const uploadsDir = join(process.cwd(), 'uploads');
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads' });

  // Seed data on startup
  const dataSource = app.get(DataSource);
  await seedVocabulary(dataSource);
  // These accounts have passwords written in this public repository, so they exist on a developer's machine only.
  // A hosted server has NODE_ENV=production or a DATABASE_URL (the same test app.module uses).
  if (process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL) {
    await seedDefaultAdmin(dataSource);
    await seedDefaultUser(dataSource);
  }

  const port = process.env.PORT ?? 3002;
  await app.listen(port);
  console.log(`PassEnglish API running on http://localhost:${port}/api`);
}
await bootstrap();
