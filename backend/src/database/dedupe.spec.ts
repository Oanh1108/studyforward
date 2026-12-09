import { describe, expect, it } from 'vitest';
import { removeDuplicateVideoLessons, type SqlRunner } from './dedupe.js';

function runner(tableExists: boolean, removed = 3, failOn?: string) {
  const log: string[] = [];
  const db: SqlRunner = {
    async query(sql) {
      const head = sql.trim().split(/\s+/).slice(0, 3).join(' ');
      log.push(head);
      if (failOn && sql.includes(failOn)) throw new Error('boom');
      if (sql.includes('to_regclass')) return { rows: [{ t: tableExists ? 'user_video_lessons' : null }] };
      if (sql.trim().startsWith('DELETE')) return { rows: [], rowCount: removed };
      return { rows: [], rowCount: 0 };
    },
  };
  return { db, log };
}

describe('removeDuplicateVideoLessons', () => {
  it('does nothing on a database that has no such table yet', async () => {
    const { db, log } = runner(false);
    expect(await removeDuplicateVideoLessons(db)).toBe(0);
    expect(log).toHaveLength(1);
  });

  it('copies the extra rows aside, then deletes them, all in one transaction', async () => {
    const { db, log } = runner(true, 4);
    expect(await removeDuplicateVideoLessons(db)).toBe(4);
    expect(log.map((l) => l.split(' ')[0])).toEqual(['SELECT', 'BEGIN', 'CREATE', 'INSERT', 'DELETE', 'COMMIT']);
  });

  it('undoes everything if a step fails, and says so', async () => {
    const { db, log } = runner(true, 1, 'DELETE FROM');
    await expect(removeDuplicateVideoLessons(db)).rejects.toThrow('boom');
    expect(log[log.length - 1]).toBe('ROLLBACK');
  });
});
