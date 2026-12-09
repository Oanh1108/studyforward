import { describe, expect, it, vi } from 'vitest';
import { DictationService, MAX_ITEMS_PER_USER } from './dictation.service.js';
import { DictationController } from './dictation.controller.js';

const key = (n: number) => `toeic-2026-test-01/p2-q${n}`;
const repoWith = (rows: any[] = []) => {
  const saved: any[] = [];
  return {
    saved,
    find: async () => rows,
    findOne: async ({ where }: any) => rows.find((r) => r.itemKey === where.itemKey) ?? null,
    count: async () => rows.length,
    create: (x: any) => x,
    save: async (x: any) => void saved.push(...[x].flat()),
  };
};
const full = () => Array.from({ length: MAX_ITEMS_PER_USER }, (_, i) => ({ itemKey: `old-${i}`, best: 1, last: 1, attempts: 1, updatedAt: 1 }));

describe('dictation progress checks', () => {
  it('records the keys the app uses and refuses anything else', async () => {
    const repo = repoWith();
    const service = new DictationService(repo as never);
    await expect(service.record(1, key(7), 80)).resolves.toMatchObject({ best: 80, attempts: 1 });
    for (const bad of ['p1-q1', 'x'.repeat(100), `${key(1)}; drop`, 5, undefined]) {
      await expect(service.record(1, bad, 80)).rejects.toMatchObject({ status: 400 });
    }
    expect(repo.saved).toHaveLength(1);
  });

  it('syncs the good entries even when some are odd', async () => {
    const repo = repoWith();
    const service = new DictationService(repo as never);
    await service.importMany(1, { 'sample-lesson': { best: 90 }, [key(1)]: { best: 'abc' }, [key(2)]: { best: 70 } });
    expect(repo.saved.map((r) => r.itemKey)).toEqual([key(2)]);
  });

  it('stops adding rows at the limit, while old items can still be updated', async () => {
    const rows = full();
    rows[0].itemKey = key(1);
    const repo = repoWith(rows);
    const service = new DictationService(repo as never);
    await expect(service.record(1, key(2), 50)).rejects.toMatchObject({ status: 400 });
    await expect(service.record(1, key(1), 50)).resolves.toMatchObject({ best: 50 });
    await service.importMany(1, { [key(3)]: { best: 70 } });
    expect(repo.saved.map((r) => r.itemKey)).toEqual([key(1)]);
  });

  it('limits how often one account may write', () => {
    const controller = new DictationController({ record: vi.fn(), importMany: vi.fn() } as never);
    const req = { user: { id: 1 } };
    for (let i = 0; i < 90; i++) controller.record(req, {});
    expect(() => controller.record(req, {})).toThrow('quá nhanh');
    for (let i = 0; i < 20; i++) controller.importMany(req, {});
    expect(() => controller.importMany(req, {})).toThrow('quá nhiều lần');
  });
});
