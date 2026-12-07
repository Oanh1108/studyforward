import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseVideo, CourseVideoWatch } from './course-video.entity.js';
import type { CourseVideoDto } from './course-video.dto.js';

/** The id inside a YouTube link (watch, youtu.be, shorts, live, embed) or a bare id; null for anything else. */
export function youtubeIdOf(value: string): string | null {
  const text = value.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const id =
    host === 'youtu.be'
      ? url.pathname.slice(1).split('/')[0]
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? (url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1] ?? '')
        : '';
  return /^[\w-]{11}$/.test(id) ? id : null;
}

/** The stored form of a request: exactly one source, and a file address must be https. */
export function toVideo(dto: CourseVideoDto) {
  const youtube = dto.youtube?.trim();
  const fileUrl = dto.fileUrl?.trim();
  if (!!youtube === !!fileUrl) throw new BadRequestException('Hãy chọn đúng một nguồn: link YouTube hoặc file video.');
  let youtubeId: string | null = null;
  if (youtube) {
    youtubeId = youtubeIdOf(youtube);
    if (!youtubeId) throw new BadRequestException('Link YouTube không hợp lệ.');
  } else if (!/^https:\/\/[^\s"'<>]+$/i.test(fileUrl!)) {
    throw new BadRequestException('Link file video phải bắt đầu bằng https://');
  }
  const title = dto.title.trim();
  const testName = dto.testName.trim();
  if (!title || !testName) throw new BadRequestException('Tên video và tên đề không được để trống.');
  return { title, testName, part: dto.part, description: dto.description?.trim() ?? '', youtubeId, fileUrl: youtube ? null : fileUrl! };
}

@Injectable()
export class CourseVideoService {
  constructor(
    @InjectRepository(CourseVideo)
    private readonly videos: Repository<CourseVideo>,
    @InjectRepository(CourseVideoWatch)
    private readonly watches: Repository<CourseVideoWatch>,
  ) {}

  async list(userId: number) {
    const [videos, watched] = await Promise.all([this.videos.find(), this.watches.find({ where: { userId } })]);
    const seen = new Set(watched.map((w) => w.videoId));
    // "Test 2" before "Test 10"
    const order = new Intl.Collator('vi', { numeric: true });
    return videos
      .sort((a, b) => order.compare(a.testName, b.testName) || a.part - b.part || order.compare(a.title, b.title) || a.id - b.id)
      .map((v) => ({ ...v, watched: seen.has(v.id) }));
  }

  create(dto: CourseVideoDto) {
    return this.videos.save(this.videos.create(toVideo(dto)));
  }

  async update(id: number, dto: CourseVideoDto) {
    const video = await this.find(id);
    return this.videos.save(Object.assign(video, toVideo(dto)));
  }

  async remove(id: number) {
    const video = await this.find(id);
    await this.watches.delete({ videoId: id });
    await this.videos.remove(video);
    return { success: true };
  }

  async setWatched(userId: number, videoId: number, watched: boolean) {
    await this.find(videoId);
    if (watched) await this.watches.upsert({ userId, videoId }, ['userId', 'videoId']);
    else await this.watches.delete({ userId, videoId });
    return { success: true, watched };
  }

  private async find(id: number) {
    // an undefined or NaN id would be dropped from the query and match some other row
    const video = Number.isInteger(id) ? await this.videos.findOne({ where: { id } }) : null;
    if (!video) throw new NotFoundException('Không tìm thấy video.');
    return video;
  }
}
