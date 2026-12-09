import { describe, expect, it } from 'vitest';
import { sanitizeBulkPath } from './bulk-path.js';

const ok = { title: ' A2 ', sections: [{ title: 'Chặng 1', items: [{ title: 'Buổi 1', type: 'shadowing' }] }] };

describe('sanitizeBulkPath', () => {
  it('keeps a good path and trims it', () => {
    expect(sanitizeBulkPath(ok)).toMatchObject({ title: 'A2', sections: [{ title: 'Chặng 1', items: [{ type: 'shadowing' }] }] });
  });
  it('ignores owner, privacy and ids sent in the request', () => {
    const out = sanitizeBulkPath({ ...ok, userId: 99, isPrivate: false, id: 5 }) as unknown as Record<string, unknown>;
    expect(out.userId).toBeUndefined();
    expect(out.isPrivate).toBeUndefined();
    expect(out.id).toBeUndefined();
  });
  it('rejects a missing title, no sections, or an unknown kind of step', () => {
    expect(() => sanitizeBulkPath({ ...ok, title: ' ' })).toThrow();
    expect(() => sanitizeBulkPath({ title: 'x', sections: [] })).toThrow();
    expect(() => sanitizeBulkPath({ title: 'x', sections: [{ title: 's', items: [{ title: 'i', type: 'exec' }] }] })).toThrow();
  });
  it('keeps only web links as a reference', () => {
    const out = sanitizeBulkPath({
      title: 'x',
      sections: [{ title: 's', items: [{ title: 'a', type: 'youtube', referenceId: 'javascript:1' }, { title: 'b', type: 'youtube', referenceId: 'https://e.com' }] }],
    });
    expect(out.sections[0].items[0].referenceId).toBeUndefined();
    expect(out.sections[0].items[1].referenceId).toBe('https://e.com');
  });
  it('keeps the id of a course lesson, but only for a lesson step', () => {
    const out = sanitizeBulkPath({
      title: 'x',
      sections: [
        {
          title: 's',
          items: [
            { title: 'a', type: 'lesson', referenceId: 'gt-a2-03' },
            { title: 'b', type: 'vocab', referenceId: 'gt-a2-03' },
            { title: 'c', type: 'lesson', referenceId: '../x y' },
          ],
        },
      ],
    });
    expect(out.sections[0].items.map((i) => i.referenceId)).toEqual(['gt-a2-03', undefined, undefined]);
  });
  it('limits the size of a path', () => {
    const many = Array.from({ length: 31 }, (_, i) => ({ title: `s${i}`, items: [] }));
    expect(() => sanitizeBulkPath({ title: 'x', sections: many })).toThrow();
    const big = { title: 'x', sections: Array.from({ length: 6 }, () => ({ title: 's', items: Array.from({ length: 51 }, () => ({ title: 'i', type: 'vocab' })) })) };
    expect(() => sanitizeBulkPath(big)).toThrow(/300/);
  });
});
