/**
 * Stores the captions of every video in the ready-made library (frontend/lib/listening/library.ts), so the first
 * learner to open one does not make the server ask YouTube, which often refuses servers in the cloud.
 *
 * Run it from a computer YouTube talks to (your own), after `npm run build`:
 *
 *   node scripts/warm-library.mjs                       the database in .env (local)
 *   DATABASE_URL=<the live database> node scripts/warm-library.mjs --yes
 *
 * Writing to a database that is not on this computer needs --yes. The paid caption service is never used here.
 * Safe to run again: videos whose captions are stored and recent are skipped.
 */
import fs from 'node:fs';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

try {
  process.loadEnvFile('.env'); // does not replace what the shell already set
} catch {
  /* no .env: only the shell's settings are used */
}
delete process.env.SUPADATA_API_KEY;

const url = process.env.DATABASE_URL;
const host = url ? new URL(url).hostname : process.env.DB_HOST || 'localhost';
const local = ['localhost', '127.0.0.1', '::1'].includes(host);
if (!local && !process.argv.includes('--yes')) {
  console.error(`This would write to ${host}, which is not this computer. Run again with --yes if that is what you want.`);
  process.exit(1);
}
console.log(`Database: ${host}${url ? ' (DATABASE_URL)' : ''}`);

const { MediaService } = await import('../dist/media/media.service.js');
const { UserVideoLesson, YoutubeTranscriptCache } = await import('../dist/media/media.entity.js');

const library = fs.readFileSync('../frontend/lib/listening/library.ts', 'utf8');
const ids = [...library.matchAll(/\('(?:A1|A2|B1|B2|C1)', '([\w-]{11})'/g)].map((m) => m[1]);
if (ids.length === 0) throw new Error('No videos found in the library file.');

class WarmModule {}
Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      ...(url
        ? { url, ssl: { rejectUnauthorized: false } }
        : { host, port: Number(process.env.DB_PORT || 5432), username: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_NAME, ssl: false }),
      entities: [UserVideoLesson, YoutubeTranscriptCache],
      synchronize: false,
    }),
    TypeOrmModule.forFeature([UserVideoLesson, YoutubeTranscriptCache]),
  ],
  providers: [MediaService],
})(WarmModule);

const app = await NestFactory.createApplicationContext(WarmModule, { logger: ['error'] });
const media = app.get(MediaService);
const failed = [];
let stored = 0;
for (const [i, id] of ids.entries()) {
  try {
    const { segments } = await media.fetchTranscript(id);
    stored++;
    console.log(`[${i + 1}/${ids.length}] ${id}: ${segments.length} lines`);
  } catch (error) {
    failed.push(id);
    console.log(`[${i + 1}/${ids.length}] ${id}: FAILED ${error?.response?.message ?? error?.message ?? error}`);
  }
  await new Promise((resolve) => setTimeout(resolve, 1500)); // gently, one at a time
}
await app.close();
console.log(`\nDone: ${stored} stored or already there, ${failed.length} failed${failed.length ? `: ${failed.join(', ')}` : ''}.`);
process.exit(failed.length ? 2 : 0);
