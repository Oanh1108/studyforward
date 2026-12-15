import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { CourseLanguage } from '../common/course-language.js';
import { In, Repository } from 'typeorm';
import { CoursePlaylistAccess, CourseVideo, CourseVideoProgress, CourseVideoWatch, EVERYONE } from './course-video.entity.js';
import type { CourseVideoDto, ProgressDto } from './course-video.dto.js';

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
  return { ...(dto.language ? { language: dto.language } : {}), kind: dto.kind ?? 'test', title, testName, part: dto.part, description: dto.description?.trim() ?? '', youtubeId, fileUrl: youtube ? null : fileUrl!, coverUrl };
}

/** Past this share of a video it has been watched: the last seconds are goodbyes. */
const FINISHED_AT = 0.95;
const MIN_KEPT_SECONDS = 5;

@Injectable()
export class CourseVideoService {
  constructor(
    @InjectRepository(CourseVideo)
    private readonly videos: Repository<CourseVideo>,
    @InjectRepository(CourseVideoWatch)
    private readonly watches: Repository<CourseVideoWatch>,
    @InjectRepository(CoursePlaylistAccess)
    private readonly access: Repository<CoursePlaylistAccess>,
    @InjectRepository(CourseVideoProgress)
    private readonly progress: Repository<CourseVideoProgress>,
  ) {}

  /** An admin sees everything; anybody else the public playlists and those granted to them. */
  async list(userId: number, isAdmin = false, language: CourseLanguage = 'en') {
    const [all, watched, allowed, shared, stopped, everyWatch, everyStop] = await Promise.all([
      this.videos.find({ where: { language } }),
      this.watches.find({ where: { userId } }),
      isAdmin ? null : this.allowedTests(userId),
      this.access.find({ where: { userId: EVERYONE } }),
      this.progress.find({ where: { userId } }),
      this.watches.find({ select: { videoId: true, userId: true } }),
      this.progress.find({ select: { videoId: true, userId: true } }),
    ]);
    // "views": the accounts that have started or finished a video, each counted once
    const viewers = new Map<number, Set<unknown>>();
    for (const row of [...everyWatch, ...everyStop]) {
      if (!viewers.has(row.videoId)) viewers.set(row.videoId, new Set());
      viewers.get(row.videoId)!.add(row.userId);
    }
    const left = new Map(stopped.map((p) => [p.videoId, p]));
    const open = new Set(shared.map((r) => r.testName));
    const videos = allowed ? all.filter((v) => allowed.has(v.testName)) : all;
    const seen = new Set(watched.map((w) => w.videoId));
    // "Test 2" before "Test 10"
    const order = new Intl.Collator('vi', { numeric: true });
    return videos
      .sort((a, b) => order.compare(a.testName, b.testName) || a.part - b.part || order.compare(a.title, b.title) || a.id - b.id)
      .map((v) => ({
        ...v,
        watched: seen.has(v.id),
        viewCount: viewers.get(v.id)?.size ?? 0,
        isPublic: open.has(v.testName),
        durationSeconds: v.durationSeconds ?? left.get(v.id)?.durationSeconds ?? null,
        positionSeconds: left.get(v.id)?.positionSeconds ?? 0,
        lastPlayedAt: left.get(v.id)?.updatedAt ?? null,
      }));
  }

  create(dto: CourseVideoDto) {
    return this.videos.save(this.videos.create({ ...toVideo(dto), durationSeconds: dto.durationSeconds ?? null }));
  }

  async update(id: number, dto: CourseVideoDto) {
    const video = await this.find(id);
    const next = toVideo(dto);
    // another recording: the old length and the places people stopped at mean nothing any more
    const replaced = next.youtubeId !== video.youtubeId || next.fileUrl !== video.fileUrl;
    if (replaced) await this.progress.delete({ videoId: id });
    const durationSeconds = dto.durationSeconds ?? (replaced ? null : video.durationSeconds);
    return this.videos.save(Object.assign(video, next, { durationSeconds }));
  }

  async remove(id: number) {
    const video = await this.find(id);
    await this.watches.delete({ videoId: id });
    await this.progress.delete({ videoId: id });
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
    await this.watchable(userId, videoId, isAdmin);
    if (watched) await this.markWatched(userId, videoId);
    else await this.watches.delete({ userId, videoId });
    return { success: true, watched };
  }

  /** Remembers where this account is in a video; near the end it counts as watched instead. */
  async saveProgress(userId: number, videoId: number, dto: ProgressDto, isAdmin = false) {
    const video = await this.watchable(userId, videoId, isAdmin);
    // everyone sees the video's length, so only an admin's player may set it
    if (isAdmin && dto.durationSeconds && dto.durationSeconds !== video.durationSeconds) {
      await this.videos.update(videoId, { durationSeconds: dto.durationSeconds });
    }
    const length = video.durationSeconds ?? dto.durationSeconds ?? null;
    if (length && dto.positionSeconds >= length * FINISHED_AT) {
      await this.markWatched(userId, videoId);
      return { watched: true };
    }
    // a few seconds is a look, not a place to come back to
    if (dto.positionSeconds >= MIN_KEPT_SECONDS) {
      await this.progress.upsert({ userId, videoId, positionSeconds: dto.positionSeconds, durationSeconds: length }, ['userId', 'videoId']);
    }
    return { watched: false };
  }

  private async markWatched(userId: number, videoId: number) {
    await this.watches.upsert({ userId, videoId }, ['userId', 'videoId']);
    await this.progress.delete({ userId, videoId });
  }

  private async watchable(userId: number, videoId: number, isAdmin: boolean) {
    const video = await this.find(videoId);
    if (!isAdmin && !(await this.allowedTests(userId)).has(video.testName)) throw new NotFoundException('Không tìm thấy video.');
    return video;
  }

  private async find(id: number) {
    // an undefined or NaN id would be dropped from the query and match some other row
    const video = Number.isInteger(id) ? await this.videos.findOne({ where: { id } }) : null;
    if (!video) throw new NotFoundException('Không tìm thấy video.');
    return video;
  }
}
