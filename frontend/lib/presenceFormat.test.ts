import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSpan, spans, startOfVietnamDayMs } from './presenceFormat.ts';

const MIN = 60_000;

test('formatSpan names minutes, hours and days in Vietnamese', () => {
  assert.equal(formatSpan(0), 'dưới 1 phút');
  assert.equal(formatSpan(59_000), 'dưới 1 phút');
  assert.equal(formatSpan(5 * MIN), '5 phút');
  assert.equal(formatSpan(60 * MIN), '1 giờ');
  assert.equal(formatSpan(65 * MIN), '1 giờ 05 phút');
  assert.equal(formatSpan(26 * 60 * MIN), '1 ngày 2 giờ');
  assert.equal(formatSpan(48 * 60 * MIN), '2 ngày');
  assert.equal(formatSpan(-5 * MIN), 'dưới 1 phút'); // a clock a little behind never shows a negative time
});

test('an online person shows how long they have been here, an offline one how long they are gone', () => {
  const now = Date.parse('2026-12-09T07:00:00Z');
  const iso = (minutesAgo: number) => new Date(now - minutesAgo * MIN).toISOString();

  assert.deepEqual(spans({ status: 'online', sessionStartedAt: iso(12), lastSeenAt: iso(0) }, now), {
    here: '12 phút',
    gone: null,
    lastVisit: null,
  });
  assert.deepEqual(spans({ status: 'offline', sessionStartedAt: iso(50), lastSeenAt: iso(20) }, now), {
    here: null,
    gone: '20 phút',
    lastVisit: '30 phút',
  });
});

test('the day starts at midnight in Vietnam, not at midnight UTC', () => {
  const noon = Date.parse('2026-12-08T05:00:00Z'); // 12:00 in Vietnam
  assert.equal(new Date(startOfVietnamDayMs(noon)).toISOString(), '2026-12-07T17:00:00.000Z');
  assert.equal(startOfVietnamDayMs(Date.parse('2026-12-07T17:00:00Z')), Date.parse('2026-12-07T17:00:00Z'));
  assert.equal(new Date(startOfVietnamDayMs(Date.parse('2026-12-07T16:59:00Z'))).toISOString(), '2026-12-06T17:00:00.000Z');
});
