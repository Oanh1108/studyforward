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
    const none = { find: async () => [] } as never;
    const list = await new CourseVideoService(videos as never, watches as never, none, none).list(7, true);
    expect(list.map((v) => [v.id, v.watched])).toEqual([[3, true], [2, false], [1, false]]);
  });

  it('counts each account once for a video it watched or started', async () => {
    const videos = { find: async () => [row(1, 'Test 1', 1), row(2, 'Test 1', 2)] };
    const watches = { find: async () => [{ videoId: 1, userId: 5 }, { videoId: 1, userId: 6 }] };
    const progress = { find: async () => [{ videoId: 1, userId: 6 }, { videoId: 1, userId: 7 }] };
    const none = { find: async () => [] } as never;
    const list = await new CourseVideoService(videos as never, watches as never, none, progress as never).list(5, true);
    expect(list.map((v) => [v.id, v.viewCount])).toEqual([[1, 3], [2, 0]]);
  });

  it('answers not-found for a bad id instead of touching another row', async () => {
    const videos = { findOne: vi.fn(), remove: vi.fn() };
    const service = new CourseVideoService(videos as never, { delete: vi.fn() } as never, {} as never, {} as never);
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
  const service = new CourseVideoService(videos as never, watches as never, grants as never, { find: async () => [], delete: async () => {} } as never);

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

describe('bulk playlist access', () => {
  function setup() {
    const videos = { find: async () => [{ testName: 'Test 1' }, { testName: 'Test 2' }, { testName: 'Test 2' }] };
    const upserts: Array<{ rows: unknown; keys: unknown }> = [];
    const deletes: unknown[] = [];
    const grants = {
      upsert: async (rows: unknown, keys: unknown) => void upserts.push({ rows, keys }),
      delete: async (where: unknown) => void deletes.push(where),
    };
    return { service: new CourseVideoService(videos as never, {} as never, grants as never, {} as never), upserts, deletes };
  }

  it('grants one account every chosen playlist in one go, ignoring names that do not exist', async () => {
    const { service, upserts } = setup();
    const out = await service.setPlaylistAccessMany(['Test 1', ' Test 2 ', 'Test 1', 'Nope'], 7, true);
    expect(out).toEqual({ success: true, allowed: true, count: 2 });
    expect(upserts).toHaveLength(1);
    expect(upserts[0].rows).toEqual([{ testName: 'Test 1', userId: 7 }, { testName: 'Test 2', userId: 7 }]);
  });

  it('makes several playlists private by withdrawing the public grant', async () => {
    const { service, deletes } = setup();
    await service.setPlaylistAccessMany(['Test 1', 'Test 2'], 0, false);
    expect(deletes).toHaveLength(1);
    expect(JSON.stringify(deletes[0])).toContain('"userId":0');
  });

  it('does nothing when none of the names is a playlist', async () => {
    const { service, upserts, deletes } = setup();
    expect(await service.setPlaylistAccessMany(['Nope'], 7, true)).toMatchObject({ count: 0 });
    expect(upserts).toHaveLength(0);
    expect(deletes).toHaveLength(0);
  });

  it('survives the validation pipe, and refuses an empty or oversized list', async () => {
    const { BulkPlaylistAccessDto } = await import('./course-video.dto.js');
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const ok = await pipe.transform({ testNames: ['Test 1'], userId: 0, allowed: true, extra: 1 }, { type: 'body', metatype: BulkPlaylistAccessDto });
    expect(ok).toMatchObject({ testNames: ['Test 1'], userId: 0, allowed: true });
    expect(ok).not.toHaveProperty('extra');
    await expect(pipe.transform({ testNames: [], userId: 0, allowed: true }, { type: 'body', metatype: BulkPlaylistAccessDto })).rejects.toBeDefined();
    await expect(
      pipe.transform({ testNames: Array.from({ length: 201 }, (_, i) => `T${i}`), userId: 0, allowed: true }, { type: 'body', metatype: BulkPlaylistAccessDto }),
    ).rejects.toBeDefined();
    await expect(pipe.transform({ testNames: [''], userId: 0, allowed: true }, { type: 'body', metatype: BulkPlaylistAccessDto })).rejects.toBeDefined();
  });
});
