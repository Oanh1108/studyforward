import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveActiveHoliday } from './holidayThemes2027.ts';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

test('today (9 Dec 2026) already shows Christmas 2026 in auto mode', () => {
  const h = resolveActiveHoliday('auto', day(2026, 12, 9));
  assert.equal(h?.id, 'christmas_2027');
  assert.equal(h?.date, '2026-12-25');
  assert.match(h?.defaultGreeting ?? '', /2026/);
  assert.doesNotMatch(h?.name ?? '', /2027/);
});

test('Tet 2026 is Binh Ngo and Tet 2027 is Dinh Mui', () => {
  assert.match(resolveActiveHoliday('auto', day(2026, 2, 17))?.name ?? '', /Bính Ngọ/);
  assert.match(resolveActiveHoliday('auto', day(2027, 2, 6))?.name ?? '', /Đinh Mùi/);
});

test('2026 dates of the other holidays', () => {
  const at = (m: number, d: number) => resolveActiveHoliday('auto', day(2026, m, d))?.id;
  assert.equal(at(3, 8), 'womens_day_2027');
  assert.equal(at(4, 30), 'reunification_2027');
  assert.equal(at(9, 2), 'national_day_2027');
  assert.equal(at(9, 25), 'mid_autumn_2027');
  assert.equal(at(11, 20), 'teachers_day_2027');
});

test('on 25 Dec, Christmas wins over the New Year that follows', () => {
  assert.equal(resolveActiveHoliday('auto', day(2026, 12, 25))?.id, 'christmas_2027');
  assert.equal(resolveActiveHoliday('auto', day(2027, 1, 1))?.id, 'new_year_2027');
});

test('a quiet day has no holiday, and a chosen one picks the nearest year', () => {
  assert.equal(resolveActiveHoliday('auto', day(2026, 7, 10)), null);
  assert.equal(resolveActiveHoliday('default', day(2026, 12, 9)), null);
  assert.equal(resolveActiveHoliday('tet_2027', day(2026, 12, 9))?.date, '2027-02-06');
  assert.equal(resolveActiveHoliday('christmas_2027', day(2026, 12, 9))?.date, '2026-12-25');
});
