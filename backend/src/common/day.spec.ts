import { describe, expect, it } from 'vitest';
import { dayKey, weekOf } from './day.js';

describe('day', () => {
  it('counts the early morning in Vietnam on the new day', () => {
    expect(dayKey(Date.parse('2026-12-08T16:59:00Z'))).toBe('2026-12-08'); // 23:59 in Vietnam
    expect(dayKey(Date.parse('2026-12-08T17:00:00Z'))).toBe('2026-12-09'); // midnight
    expect(dayKey(Date.parse('2026-12-08T23:30:00Z'))).toBe('2026-12-09'); // 6:30
  });

  it('gives the week from Monday to Sunday', () => {
    const week = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    expect(weekOf('2026-12-07')).toEqual(week);
    expect(weekOf('2026-12-13')).toEqual(week);
  });
});
