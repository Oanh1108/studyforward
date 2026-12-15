import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { MAX_VIDEOS, VideoPracticeService } from './video-practice.service.js';
import { SaveMarksDto } from './video-practice.dto.js';

const repo = (row: unknown = null, count = 0) => ({
  findOne: vi.fn().mockResolvedValue(row),
  count: vi.fn().mockResolvedValue(count),
  find: vi.fn().mockResolvedValue([{ id: 3 }]),
  delete: vi.fn(),
  upsert: vi.fn(),
});
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const read = (body: unknown) => pipe.transform(body, { type: 'body', metatype: SaveMarksDto });

describe('video practice marks', () => {
  it('asks only for the caller own row', async () => {
    const rows = repo({ marks: { reads: { '1:Hi.': 90 }, hard: [] } });
    const service = new VideoPracticeService(rows as never);
    expect(await service.get(7, 'aqz-KE-bpKQ')).toEqual({ marks: { reads: { '1:Hi.': 90 }, hard: [] } });
    expect(rows.findOne).toHaveBeenCalledWith({ where: { userId: 7, videoId: 'aqz-KE-bpKQ' } });
    await expect(service.get(7, '../users')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps line keys through validation, and drops what is not a mark', async () => {
    const rows = repo();
    const body = await read({ reads: { '1:And where do they live?': 80, '1:Own.': null, '1:Bad.': 500, '1:Text.': 'x', ['x'.repeat(700)]: 1 }, hard: ['1:Own.'], userId: 99 });
    await new VideoPracticeService(rows as never).save(7, 'aqz-KE-bpKQ', body);
    expect(rows.upsert).toHaveBeenCalledWith(
      { userId: 7, videoId: 'aqz-KE-bpKQ', marks: { reads: { '1:And where do they live?': 80, '1:Own.': null }, hard: ['1:Own.'], fill: {}, quiz: null } },
      ['userId', 'videoId'],
    );
  });

  it('keeps gap-filling and quiz results, and drops impossible ones', async () => {
    const rows = repo();
    const save = async (body: unknown) => new VideoPracticeService(rows as never).save(7, 'aqz-KE-bpKQ', await read(body));
    await save({ reads: {}, hard: [], fill: { '1:Hi.': true, '1:No.': 'yes' }, quiz: { right: 4, total: 6, best: 83, userId: 9 } });
    expect(rows.upsert.mock.calls[0][0].marks).toMatchObject({ fill: { '1:Hi.': true }, quiz: { right: 4, total: 6, best: 83 } });
    await save({ reads: {}, hard: [], quiz: { right: 7, total: 6, best: 100 } });
    expect(rows.upsert.mock.calls[1][0].marks.quiz).toBeNull();
  });

  it('refuses a body of the wrong shape', async () => {
    await expect(read({ reads: 'x', hard: [] })).rejects.toBeInstanceOf(BadRequestException);
    await expect(read({ reads: {}, hard: [1] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('drops the video left longest once an account has its fill', async () => {
    const rows = repo(null, MAX_VIDEOS);
    await new VideoPracticeService(rows as never).save(7, 'aqz-KE-bpKQ', { reads: {}, hard: [] });
    expect(rows.delete).toHaveBeenCalledWith({ id: 3 });
  });
});
