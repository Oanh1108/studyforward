import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CourseVideoDto } from './course-video.dto.js';
import { CourseVideoService, toVideo, youtubeIdOf } from './course-video.service.js';

const base = { title: 'Chữa Part 5', testName: 'ETS 2024 Test 1', part: 5 };

describe('youtubeIdOf', () => {
  it('reads the usual kinds of link', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
      'dQw4w9WgXcQ',
    ]) {
      expect(youtubeIdOf(link)).toBe('dQw4w9WgXcQ');
    }
  });

  it('refuses other sites and junk', () => {
    for (const link of ['https://evil.example/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', 'xin chào', '']) {
      expect(youtubeIdOf(link)).toBeNull();
    }
  });
});

describe('toVideo', () => {
  it('is a test correction unless said to be theory', () => {
    const youtube = 'dQw4w9WgXcQ';
    expect(toVideo({ ...base, youtube }).kind).toBe('test');
    expect(toVideo({ ...base, youtube, kind: 'theory' }).kind).toBe('theory');
  });

  it('takes exactly one source', () => {
    expect(() => toVideo({ ...base })).toThrow();
    expect(() => toVideo({ ...base, youtube: 'dQw4w9WgXcQ', fileUrl: 'https://x.test/a.mp4' })).toThrow();
    expect(toVideo({ ...base, youtube: 'https://youtu.be/dQw4w9WgXcQ' })).toMatchObject({ youtubeId: 'dQw4w9WgXcQ', fileUrl: null });
    expect(toVideo({ ...base, fileUrl: 'https://x.test/a.mp4' })).toMatchObject({ youtubeId: null, fileUrl: 'https://x.test/a.mp4' });
  });

  it('keeps a cover only when it is an https address', () => {
    const youtube = 'dQw4w9WgXcQ';
    expect(toVideo({ ...base, youtube }).coverUrl).toBeNull();
    expect(toVideo({ ...base, youtube, coverUrl: 'https://x.test/a.png' }).coverUrl).toBe('https://x.test/a.png');
    expect(() => toVideo({ ...base, youtube, coverUrl: 'javascript:alert(1)' })).toThrow();
  });

  it('only plays files over https', () => {
    for (const fileUrl of ['javascript:alert(1)', 'http://x.test/a.mp4', 'data:video/mp4;base64,AAA']) {
      expect(() => toVideo({ ...base, fileUrl })).toThrow();
    }
  });

  it('survives the validation pipe with every field', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const got = await pipe.transform({ ...base, description: 'd', youtube: 'dQw4w9WgXcQ', id: 99 }, { type: 'body', metatype: CourseVideoDto });
    expect(got).toMatchObject({ ...base, description: 'd', youtube: 'dQw4w9WgXcQ' });
    expect(got).not.toHaveProperty('id');
  });
});

describe('CourseVideoService', () => {
  const row = (id: number, testName: string, part: number) => ({ id, testName, part, title: 't' });

  it('lists tests in number order and marks what this learner watched', async () => {
    const videos = { find: vi.fn(async () => [row(1, 'Test 10', 1), row(2, 'Test 2', 5), row(3, 'Test 2', 1)]) };
    const watches = { find: vi.fn(async () => [{ videoId: 3 }]) };
    const list = await new CourseVideoService(videos as never, watches as never, { find: async () => [] } as never).list(7, true);
    expect(list.map((v) => [v.id, v.watched])).toEqual([[3, true], [2, false], [1, false]]);
  });

  it('answers not-found for a bad id instead of touching another row', async () => {
    const videos = { findOne: vi.fn(), remove: vi.fn() };
    const service = new CourseVideoService(videos as never, { delete: vi.fn() } as never, {} as never);
    await expect(service.remove(Number('abc'))).rejects.toMatchObject({ status: 404 });
    expect(videos.findOne).not.toHaveBeenCalled();
  });
});

describe('playlist access', () => {
  const videos = {
    find: async () => [
      { id: 1, testName: 'Test 1', part: 5, title: 'a' },
      { id: 2, testName: 'Test 2', part: 5, title: 'b' },
    ],
    findOne: async () => ({ id: 2, testName: 'Test 2' }),
  };
  const watches = { find: async () => [], upsert: vi.fn() };
  /** Account 7 was granted "Test 1" only. */
  const rows = [{ userId: 7, testName: 'Test 1' }];
  const grants = {
    find: async ({ where }: { where: { userId: number } | { userId: number }[] }) => {
      const ids = [where].flat().map((w) => w.userId);
      return rows.filter((r) => ids.includes(r.userId));
    },
  };
  const service = new CourseVideoService(videos as never, watches as never, grants as never);

  it('shows a learner only the granted playlists, and an admin all of them', async () => {
    expect((await service.list(7)).map((v) => v.id)).toEqual([1]);
    expect(await service.list(8)).toEqual([]);
    expect((await service.list(8, true)).map((v) => v.id)).toEqual([1, 2]);
  });

  it('shows a public playlist to every account', async () => {
    rows.push({ userId: 0, testName: 'Test 2' });
    expect((await service.list(8)).map((v) => [v.id, v.isPublic])).toEqual([[2, true]]);
    expect((await service.list(7)).map((v) => v.id)).toEqual([1, 2]);
    rows.pop();
  });

  it('refuses to mark a video of a playlist that was not granted', async () => {
    await expect(service.setWatched(7, 2, true)).rejects.toMatchObject({ status: 404 });
    expect(watches.upsert).not.toHaveBeenCalled();
  });
});
