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
  it('takes exactly one source', () => {
    expect(() => toVideo({ ...base })).toThrow();
    expect(() => toVideo({ ...base, youtube: 'dQw4w9WgXcQ', fileUrl: 'https://x.test/a.mp4' })).toThrow();
    expect(toVideo({ ...base, youtube: 'https://youtu.be/dQw4w9WgXcQ' })).toMatchObject({ youtubeId: 'dQw4w9WgXcQ', fileUrl: null });
    expect(toVideo({ ...base, fileUrl: 'https://x.test/a.mp4' })).toMatchObject({ youtubeId: null, fileUrl: 'https://x.test/a.mp4' });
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
    const list = await new CourseVideoService(videos as never, watches as never).list(7);
    expect(list.map((v) => [v.id, v.watched])).toEqual([[3, true], [2, false], [1, false]]);
  });

  it('answers not-found for a bad id instead of touching another row', async () => {
    const videos = { findOne: vi.fn(), remove: vi.fn() };
    const service = new CourseVideoService(videos as never, { delete: vi.fn() } as never);
    await expect(service.remove(Number('abc'))).rejects.toMatchObject({ status: 404 });
    expect(videos.findOne).not.toHaveBeenCalled();
  });
});
