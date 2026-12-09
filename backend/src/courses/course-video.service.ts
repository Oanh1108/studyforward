import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CoursePlaylistAccess, CourseVideo, CourseVideoWatch, EVERYONE } from './course-video.entity.js';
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
  const coverUrl = dto.coverUrl?.trim() || null;
  if (coverUrl && !/^https:\/\/[^\s"'<>]+$/i.test(coverUrl)) throw new BadRequestException('Link ảnh bìa phải bắt đầu bằng https://');
  const title = dto.title.trim();
  const testName = dto.testName.trim();
  if (!title || !testName) throw new BadRequestException('Tên video và tên đề (hoặc chủ đề) không được để trống.');
  return { kind: dto.kind ?? 'test', title, testName, part: dto.part, description: dto.description?.trim() ?? '', youtubeId, fileUrl: youtube ? null : fileUrl!, coverUrl };
}

@Injectable()
export class CourseVideoService {
  constructor(
    @InjectRepository(CourseVideo)
    private readonly videos: Repository<CourseVideo>,
    @InjectRepository(CourseVideoWatch)
    private readonly watches: Repository<CourseVideoWatch>,
    @InjectRepository(CoursePlaylistAccess)
    private readonly access: Repository<CoursePlaylistAccess>,
  ) {}

  /** An admin sees everything; anybody else the public playlists and those granted to them. */
  async list(userId: number, isAdmin = false) {
    const [all, watched, allowed, shared] = await Promise.all([
      this.videos.find(),
      this.watches.find({ where: { userId } }),
      isAdmin ? null : this.allowedTests(userId),
      this.access.find({ where: { userId: EVERYONE } }),
    ]);
    const open = new Set(shared.map((r) => r.testName));
    const videos = allowed ? all.filter((v) => allowed.has(v.testName)) : all;
    const seen = new Set(watched.map((w) => w.videoId));
    // "Test 2" before "Test 10"
    const order = new Intl.Collator('vi', { numeric: true });
    return videos
      .sort((a, b) => order.compare(a.testName, b.testName) || a.part - b.part || order.compare(a.title, b.title) || a.id - b.id)
      .map((v) => ({ ...v, watched: seen.has(v.id), isPublic: open.has(v.testName) }));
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

  /** Whether a playlist is public, and the ids of the accounts granted it one by one. */
  async playlistAccess(testName: string) {
    // an empty filter would be dropped from the query and return every grant
    const rows = testName ? await this.access.find({ where: { testName } }) : [];
    return { isPublic: rows.some((r) => r.userId === EVERYONE), userIds: rows.map((r) => r.userId).filter((id) => id !== EVERYONE) };
  }

  async setPlaylistAccess(testName: string, userId: number, allowed: boolean) {
    if (allowed) await this.access.upsert({ testName, userId }, ['userId', 'testName']);
    else await this.access.delete({ testName, userId });
    return { success: true, allowed };
  }

  /** The same grant (or withdrawal) for many playlists. Names that match no video are ignored. */
  async setPlaylistAccessMany(testNames: string[], userId: number, allowed: boolean) {
    const known = new Set((await this.videos.find({ select: { testName: true } })).map((v) => v.testName));
    const names = [...new Set(testNames.map((n) => n.trim()))].filter((n) => known.has(n));
    if (names.length > 0) {
      if (allowed) await this.access.upsert(names.map((testName) => ({ testName, userId })), ['userId', 'testName']);
      else await this.access.delete({ userId, testName: In(names) });
    }
    return { success: true, allowed, count: names.length };
  }

  private async allowedTests(userId: number) {
    // without a user id the filter would match every row
    const mine = Number.isInteger(userId) ? [{ userId }] : [];
    const rows = await this.access.find({ where: [...mine, { userId: EVERYONE }] });
    return new Set(rows.map((r) => r.testName));
  }

  async setWatched(userId: number, videoId: number, watched: boolean, isAdmin = false) {
    const video = await this.find(videoId);
    if (!isAdmin && !(await this.allowedTests(userId)).has(video.testName)) throw new NotFoundException('Không tìm thấy video.');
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
