import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VideoPractice, type PracticeMarks } from './video-practice.entity.js';
import { MAX_LINES, type SaveMarksDto } from './video-practice.dto.js';

/** Videos one account keeps marks for; beyond this the one left longest is dropped. */
export const MAX_VIDEOS = 500;
const MAX_LINE_KEY = 600;

const whole = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

function cleanQuiz(raw: SaveMarksDto['quiz']): PracticeMarks['quiz'] {
  const { right, total, best } = raw ?? {};
  return whole(total, 100) && total > 0 && whole(right, total) && whole(best, 100) ? { right, total, best } : null;
}

/** Only lines of a believable length, and scores out of 100, are kept. */
function clean(body: SaveMarksDto): PracticeMarks {
  const fits = (key: string) => key.length > 0 && key.length <= MAX_LINE_KEY;
  const reads = Object.entries(body.reads).filter(
    (e): e is [string, number | null] => fits(e[0]) && (e[1] === null || (typeof e[1] === 'number' && e[1] >= 0 && e[1] <= 100)),
  );
  const fill = Object.entries(body.fill ?? {}).filter((e): e is [string, boolean] => fits(e[0]) && typeof e[1] === 'boolean');
  return {
    reads: Object.fromEntries(reads.slice(0, MAX_LINES)),
    hard: body.hard.filter(fits),
    fill: Object.fromEntries(fill.slice(0, MAX_LINES)),
    quiz: cleanQuiz(body.quiz),
  };
}

@Injectable()
export class VideoPracticeService {
  constructor(@InjectRepository(VideoPractice) private readonly rows: Repository<VideoPractice>) {}

  private check(videoId: string) {
    if (!/^[\w-]{11}$/.test(videoId)) throw new BadRequestException('Mã video không hợp lệ.');
  }

  async get(userId: number, videoId: string): Promise<{ marks: PracticeMarks | null }> {
    this.check(videoId);
    const row = await this.rows.findOne({ where: { userId, videoId } });
    return { marks: row?.marks ?? null };
  }

  async save(userId: number, videoId: string, body: SaveMarksDto): Promise<{ success: true }> {
    this.check(videoId);
    const marks = clean(body);
    const row = await this.rows.findOne({ where: { userId, videoId } });
    if (!row && (await this.rows.count({ where: { userId } })) >= MAX_VIDEOS) {
      const [oldest] = await this.rows.find({ where: { userId }, order: { updatedAt: 'ASC' }, take: 1 });
      if (oldest) await this.rows.delete({ id: oldest.id });
    }
    // an upsert, so two tabs saving a video for the first time do not collide
    await this.rows.upsert({ userId, videoId, marks }, ['userId', 'videoId']);
    return { success: true };
  }
}
