import { describe, expect, it } from 'vitest';
import { LearningPathsService } from './learning-paths.service.js';

// the caller (user 1) owns path 10, section 20 and item 30
function setup() {
  const saved: any[] = [];
  const repo = (rows: any[]) => ({
    create: (data: any) => ({ ...data }),
    save: async (row: any) => (saved.push(row), row),
    count: async () => 0,
    findOne: async ({ where }: any) => {
      const row = rows.find((r) => Object.entries(where).every(([k, v]) => r[k] === v));
      return row ? { ...row } : null;
    },
  });
  const service = new LearningPathsService(
    repo([{ id: 10, userId: 1, title: 'Của tôi' }]) as any,
    repo([{ id: 20, pathId: 10, title: 'Phần', orderIndex: 0 }]) as any,
    repo([{ id: 30, sectionId: 20, title: 'Bài', type: 'vocab', orderIndex: 0 }]) as any,
    repo([]) as any,
  );
  return { service, saved };
}

// what a hand-made request could carry to reach somebody else's rows
const forged = { id: 99, userId: 2, pathId: 55, sectionId: 66, createdAt: '2000-01-01' } as any;

describe('LearningPathsService writes', () => {
  it('creates a new path for the caller, whatever id the request names', async () => {
    const { service, saved } = setup();
    await service.createPath(1, { ...forged, title: 'Mới', isPrivate: false });
    expect(saved[0]).toEqual({ userId: 1, title: 'Mới', isPrivate: false });
  });

  it('cannot turn a path update into a write on another path', async () => {
    const { service, saved } = setup();
    await service.updatePath(10, 1, { ...forged, title: 'Đổi', goal: 'TOEIC 700' });
    expect(saved[0]).toEqual({ id: 10, userId: 1, title: 'Đổi', goal: 'TOEIC 700' });
  });

  it('cannot move a section into another path or write over another section', async () => {
    const { service, saved } = setup();
    await service.updateSection(20, 1, { ...forged, title: 'Đổi', orderIndex: 2 });
    expect(saved[0]).toEqual({ id: 20, pathId: 10, title: 'Đổi', orderIndex: 2 });
  });

  it('creates a new step in the named section only', async () => {
    const { service, saved } = setup();
    await service.createItem(20, 1, { ...forged, title: 'Mới', type: 'youtube', referenceId: 'abc' });
    expect(saved[0]).toEqual({ sectionId: 20, orderIndex: 0, title: 'Mới', type: 'youtube', referenceId: 'abc' });
  });

  it('cannot move a step into another section or write over another step', async () => {
    const { service, saved } = setup();
    await service.updateItem(30, 1, { ...forged, title: 'Đổi' });
    expect(saved[0]).toEqual({ id: 30, sectionId: 20, title: 'Đổi', type: 'vocab', orderIndex: 0 });
  });

  it('refuses rows of a path that is not the caller\'s', async () => {
    const { service, saved } = setup();
    await expect(service.updatePath(10, 2, { title: 'x' })).rejects.toThrow();
    await expect(service.updateSection(20, 2, { title: 'x' })).rejects.toThrow();
    await expect(service.createItem(20, 2, { title: 'x' })).rejects.toThrow();
    await expect(service.updateItem(30, 2, { title: 'x' })).rejects.toThrow();
    expect(saved).toHaveLength(0);
  });
});
