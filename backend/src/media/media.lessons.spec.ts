import { describe, expect, it, vi } from 'vitest';
import { MAX_LESSONS_PER_USER, MediaService } from './media.service.js';

const lessons = (rows: any[] = []) => {
  const saved: any[] = [];
  const query = { where: vi.fn().mockReturnThis(), andWhere: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(), getMany: async () => rows.slice(0, 1) };
  return {
    saved,
    query,
    find: async () => rows.map((r) => ({ id: r.id })),
    findOne: async ({ where }: any) => rows.find((r) => r.youtubeVideoId === where.youtubeVideoId) ?? null,
    count: async () => rows.length,
    create: (x: any) => x,
    save: async (x: any) => void saved.push(x),
    createQueryBuilder: () => query,
  };
};
const body = (id: string) => ({ youtubeVideoId: id, title: 'T', transcriptData: '[]' });

describe('saved lessons', () => {
  it('stops adding lessons at the limit, while a saved one can still be updated', async () => {
    const rows = Array.from({ length: MAX_LESSONS_PER_USER }, (_, i) => ({ id: i, youtubeVideoId: `video${String(i).padStart(6, '0')}` }));
    const repo = lessons(rows);
    const service = new MediaService(repo as never, {} as never);
    await expect(service.saveVideoLesson(1, body('abcdefghijk'))).rejects.toMatchObject({ status: 400 });
    await service.saveVideoLesson(1, body('video000007'));
    expect(repo.saved).toHaveLength(1);
  });

  it('answers a change request with every id that exists and only the lessons changed since', async () => {
    const repo = lessons([{ id: 3, youtubeVideoId: 'a' }, { id: 5, youtubeVideoId: 'b' }]);
    const service = new MediaService(repo as never, {} as never);
    const since = new Date('2026-12-09T10:00:00.000Z');
    const answer = await service.getUserVideosSince(1, since);
    expect(answer.ids).toEqual([3, 5]);
    expect(answer.changed).toHaveLength(1);
    expect(repo.query.andWhere).toHaveBeenCalledWith(expect.stringContaining('milliseconds'), { since });
  });

  it('asks the caller before going to YouTube, and not at all when captions are stored', async () => {
    const cached = { updatedAt: new Date(), segmentsJson: [{ id: '1', startTime: 0, endTime: 1, text: 'Hi.' }] };
    const cache = { findOne: vi.fn().mockResolvedValue(cached), upsert: vi.fn() };
    const service = new MediaService({} as never, cache as never);
    const ask = vi.fn();
    await service.fetchTranscript('dQw4w9WgXcQ', ask);
    expect(ask).not.toHaveBeenCalled();

    cache.findOne.mockResolvedValue(null);
    const refuse = () => {
      throw new Error('limit');
    };
    await expect(service.fetchTranscript('abcdefghijk', refuse)).rejects.toThrow('limit');
  });
});
