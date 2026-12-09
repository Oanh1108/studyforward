import { describe, expect, it } from 'vitest';
import { BOOK_LESSONS, BOOK_LESSON_CONTENT } from './book-lessons.js';
import { CoursesService } from './courses.service.js';

function service(rows: Array<Record<string, unknown>>) {
  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [];
  const lessonRepo = {
    find: async (opts?: { select?: unknown; where?: unknown }) => (opts?.where ? rows : rows.map((r) => ({ id: r.id }))),
    update: async (id: string, patch: Record<string, unknown>) => {
      updates.push({ id, patch });
    },
    save: async () => undefined,
    create: (x: unknown) => x,
  };
  const svc = Object.create(CoursesService.prototype) as CoursesService;
  Object.assign(svc, { lessonRepo });
  return { svc: svc as unknown as { syncBookLessons(): Promise<void> }, updates };
}

const stored = () =>
  BOOK_LESSONS.map((l) => ({ ...l, content: structuredClone(BOOK_LESSON_CONTENT[l.id as string]) }));

describe('syncBookLessons', () => {
  it('leaves lessons that already match the code alone', async () => {
    const { svc, updates } = service(stored());
    await svc.syncBookLessons();
    expect(updates).toHaveLength(0);
  });

  it('corrects a lesson whose text differs from the code', async () => {
    const rows = stored();
    rows[2] = { ...rows[2], title: 'Old title', content: { sentence: { text: 'old', meaning: 'cũ' }, keyTerms: [], quiz: [] } };
    const { svc, updates } = service(rows);
    await svc.syncBookLessons();
    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe(BOOK_LESSONS[2].id);
    expect(updates[0].patch.title).toBe(BOOK_LESSONS[2].title);
    expect(updates[0].patch.content).toEqual(BOOK_LESSON_CONTENT[BOOK_LESSONS[2].id as string]);
  });
});
