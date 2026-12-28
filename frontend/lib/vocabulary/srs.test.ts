import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEARN_AHEAD_MS, shouldRecordAnswer, afterAnswer, buildQueue, buildSession, bumpDaily, formatInterval, forecast, isDue, kindOf, loadDaily, overview, pickNext, remaining, todayCounts, whenAgain, type Engine, type SrsWord } from './srs.ts';

const now = new Date(2026, 11, 7, 10, 0);
const at = (days: number, hour = 12) => new Date(2026, 11, 7 + days, hour).toISOString();
const word = (id: number, extra: Partial<SrsWord> = {}): SrsWord => ({ id, folderId: null, ...extra });
const reviewed = (id: number, due: number, status = 'learning') => word(id, { lastReviewedAt: at(-3), nextReviewAt: at(due), status });

const words = [word(1), reviewed(2, -2), reviewed(3, 0), reviewed(4, 1), reviewed(5, 3, 'mastered'), word(6, { nextReviewAt: at(-1) })];

test('due means reviewed before and scheduled for today or earlier', () => {
  assert.equal(isDue(words[1], now), true);
  assert.equal(isDue(words[2], now), true); // later today still counts
  assert.equal(isDue(words[3], now), false);
  assert.equal(isDue(words[5], now), false); // never reviewed: new, not overdue
});

test('the overview adds up to all the words', () => {
  const o = overview(words, now);
  assert.deepEqual(o, { due: 2, fresh: 2, learning: 3, mastered: 1 });
  assert.equal(o.fresh + o.learning + o.mastered, words.length);
});

test('overdue words are forecast today, later ones on their day', () => {
  assert.deepEqual(forecast(words, now, 4).map((d) => d.count), [2, 1, 0, 1]);
});

test('a session starts with the most overdue and respects the size', () => {
  assert.deepEqual(buildQueue(words, 'due', 0, now).map((w) => w.id), [2, 3]);
  assert.deepEqual(buildQueue(words, 'due', 1, now).map((w) => w.id), [2]);
  assert.deepEqual(buildQueue(words, 'new', 10, now).map((w) => w.id), [1, 6]);
});

test('says when a word comes back', () => {
  assert.equal(whenAgain(at(0, 23), now), 'hôm nay');
  assert.equal(whenAgain(at(1, 1), now), 'ngày mai');
  assert.equal(whenAgain(at(6), now), 'sau 6 ngày');
  assert.equal(whenAgain(null, now), '');
});

const minute = 60000;
const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
const inStep = (id: number, inMinutes: number) => word(id, { lastReviewedAt: now.toISOString(), nextReviewAt: new Date(now.getTime() + inMinutes * minute).toISOString(), fsrsState: 1, status: 'learning' });

test('formats a wait the way Anki does', () => {
  assert.equal(formatInterval(20 * 1000), '<1m');
  assert.equal(formatInterval(1 * minute), '1m');
  assert.equal(formatInterval(10 * minute), '10m');
  assert.equal(formatInterval(3 * 60 * minute), '3h');
  assert.equal(formatInterval(8 * 1440 * minute), '8d');
  assert.equal(formatInterval(45 * 1440 * minute), '1.5mo');
  assert.equal(formatInterval(500 * 1440 * minute), '1.4y');
});

test('tells new words, words in steps and reviews apart', () => {
  assert.equal(kindOf(word(1)), 'new');
  assert.equal(kindOf(inStep(2, 10)), 'learning');
  assert.equal(kindOf({ ...inStep(3, 10), fsrsState: 3 }), 'learning'); // relearning
  assert.equal(kindOf(reviewed(4, 1)), 'review');
});

test("today's numbers respect the daily limits", () => {
  const many = [...Array.from({ length: 30 }, (_, i) => word(100 + i)), ...Array.from({ length: 5 }, (_, i) => reviewed(200 + i, -1)), inStep(300, 5)];
  assert.deepEqual(todayCounts(many, now, { date: '', fresh: 0, reviews: 0 }), { learning: 1, reviews: 5, fresh: 20 });
  // 18 of today's 20 new words are already done
  assert.deepEqual(todayCounts(many, now, { date: '', fresh: 18, reviews: 3 }), { learning: 1, reviews: 5, fresh: 2 });
  assert.equal(todayCounts(many, now, { date: '', fresh: 20, reviews: 0 }).fresh, 0);
  assert.equal(todayCounts(many, now, { date: '', fresh: 0, reviews: 200 }).reviews, 0);
});

test('the daily count is kept per language and starts over the next day', () => {
  const storage = memory();
  bumpDaily(storage, 'en', 'new', now);
  bumpDaily(storage, 'en', 'new', now);
  bumpDaily(storage, 'en', 'review', now);
  bumpDaily(storage, 'en', 'learning', now); // steps are not counted
  assert.deepEqual(loadDaily(storage, 'en', now), { date: '2026-12-7', fresh: 2, reviews: 1 });
  assert.equal(loadDaily(storage, 'ja', now).fresh, 0);
  assert.equal(loadDaily(storage, 'en', new Date(2026, 11, 8, 9)).fresh, 0);
  assert.equal(loadDaily(undefined, 'en', now).fresh, 0); // no storage at all
});

test('a session shows steps first, then reviews (most overdue first), then new words', () => {
  const list = [word(1), reviewed(2, -1), reviewed(3, -4), inStep(4, 5), word(5)];
  const { learning, base } = buildSession(list, now, { date: '', fresh: 0, reviews: 0 });
  assert.deepEqual(learning.map((w) => w.id), [4]);
  assert.deepEqual(base.map((w) => w.id), [3, 2, 1, 5]);
});

test('a session stops at the day\'s limit', () => {
  const list = [...Array.from({ length: 5 }, (_, i) => word(i + 1)), reviewed(10, -1)];
  const { base } = buildSession(list, now, { date: '', fresh: 18, reviews: 200 }, { fresh: 20, reviews: 200 });
  assert.deepEqual(base.map((w) => w.id), [1, 2]); // 2 new words left, and no reviews
});

test('picks a word whose step has come due before the next review', () => {
  const engine: Engine<{ id: number }> = { base: [{ id: 1 }, { id: 2 }], learning: [{ word: { id: 9 }, dueAt: 1000 }] };
  assert.equal(pickNext(engine, 1000)?.word.id, 9);
  assert.equal(pickNext(engine, 1000)?.from, 'learning');
  assert.equal(pickNext(engine, 999)?.word.id, 1); // not due yet: carry on with the reviews
  assert.equal(pickNext(engine, 999)?.from, 'base');
});

test('with only waiting words left, shows the soonest if it is within the learn-ahead', () => {
  const engine: Engine<{ id: number }> = { base: [], learning: [{ word: { id: 7 }, dueAt: 5 * minute }, { word: { id: 8 }, dueAt: 2 * minute }] };
  assert.equal(pickNext(engine, 0)?.word.id, 8);
  assert.equal(pickNext({ base: [], learning: [{ word: { id: 7 }, dueAt: LEARN_AHEAD_MS + 1 }] }, 0), null);
  assert.equal(pickNext({ base: [], learning: [] }, 0), null);
});

test('a forgotten word is put back among the waiting ones, a graduated one is not', () => {
  const engine: Engine<{ id: number }> = { base: [], learning: [] };
  const again = afterAnswer(engine, { id: 1 }, { due: 60 * 1000, state: 1 }, 0);
  assert.deepEqual(again.learning, [{ word: { id: 1 }, dueAt: 60 * 1000 }]);
  assert.deepEqual(afterAnswer(engine, { id: 1 }, { due: 3 * 86400000, state: 2 }, 0), engine); // days away
  assert.deepEqual(afterAnswer(engine, { id: 1 }, null, 0), engine); // no preview: nothing to schedule
  assert.deepEqual(afterAnswer(engine, { id: 1 }, { due: 5 * 86400000, state: 3 }, 0), engine); // too far away
});

test('practising only changes the schedule of what is on it', () => {
  const none = undefined;
  assert.equal(shouldRecordAnswer(word(1), true, none, now), true); // a new word
  assert.equal(shouldRecordAnswer(inStep(2, 5), true, none, now), true); // in its steps
  assert.equal(shouldRecordAnswer(reviewed(3, -1), true, none, now), true); // due
  assert.equal(shouldRecordAnswer(reviewed(4, 3), true, none, now), false); // not due: right answers change nothing
  assert.equal(shouldRecordAnswer(reviewed(4, 3), false, none, now), true); // but forgetting it does
});

test('within one run a word counts once, unless a right answer is followed by a wrong one', () => {
  const due = reviewed(5, -1);
  assert.equal(shouldRecordAnswer(due, true, true, now), false); // right again
  assert.equal(shouldRecordAnswer(due, false, true, now), true); // right, then wrong
  assert.equal(shouldRecordAnswer(due, true, false, now), false); // wrong, then right: the mistake stands
  assert.equal(shouldRecordAnswer(due, false, false, now), false); // wrong twice is still one mistake
});

test('counts what is left, by kind', () => {
  const engine = { base: [reviewed(1, -1), word(2), word(3)], learning: [{ word: inStep(4, 1), dueAt: 0 }] };
  assert.deepEqual(remaining(engine), { learning: 1, reviews: 1, fresh: 2 });
});

test('daily limits: stored per language, clamped, defaults when missing or broken', async () => {
  const { clampLimit, loadLimits, saveLimits, DAILY_LIMITS } = await import('./srs.ts');
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  assert.deepEqual(loadLimits(storage, 'en'), DAILY_LIMITS);
  saveLimits(storage, 'en', { fresh: 5, reviews: 50 });
  assert.deepEqual(loadLimits(storage, 'en'), { fresh: 5, reviews: 50 });
  assert.deepEqual(loadLimits(storage, 'ja'), DAILY_LIMITS);
  assert.equal(clampLimit('12.9', 20), 12);
  assert.equal(clampLimit(-3, 20), 0);
  assert.equal(clampLimit(1e9, 20), 9999);
  assert.equal(clampLimit('abc', 20), 20);
  mem.set('sf-srs-limits-v1', '{broken');
  assert.deepEqual(loadLimits(storage, 'en'), DAILY_LIMITS);
});

test('taking an answer back also takes back its daily count, never below zero', async () => {
  const { unbumpDaily } = await import('./srs.ts');
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  bumpDaily(storage, 'en', 'new', now);
  bumpDaily(storage, 'en', 'review', now);
  assert.deepEqual(unbumpDaily(storage, 'en', 'new', now), { date: loadDaily(storage, 'en', now).date, fresh: 0, reviews: 1 });
  assert.equal(unbumpDaily(storage, 'en', 'new', now).fresh, 0);
  assert.equal(unbumpDaily(storage, 'en', 'review', now).reviews, 0);
});

test('folder choice filters the words and is remembered per language', async () => {
  const { inFolder, loadFolder, saveFolder } = await import('./srs.ts');
  const ws = [word(1, { folderId: 5 }), word(2, { folderId: null }), word(3, { folderId: 6 })];
  assert.deepEqual(inFolder(ws, 'all').map((w) => w.id), [1, 2, 3]);
  assert.deepEqual(inFolder(ws, 'none').map((w) => w.id), [2]);
  assert.deepEqual(inFolder(ws, 6).map((w) => w.id), [3]);
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  assert.equal(loadFolder(storage, 'en'), 'all');
  saveFolder(storage, 'en', 6);
  saveFolder(storage, 'ja', 'none');
  assert.equal(loadFolder(storage, 'en'), 6);
  assert.equal(loadFolder(storage, 'ja'), 'none');
  mem.set('sf-srs-folder-v1', '{"en":"junk"}');
  assert.equal(loadFolder(storage, 'en'), 'all');
});

test('custom study: more new words, reviews ahead, recently forgotten', async () => {
  const { customStudy } = await import('./srs.ts');
  const ws = [
    word(1), word(2), word(3),
    reviewed(4, 2), reviewed(5, 5), reviewed(6, 0),
    word(7, { lastReviewedAt: at(-1), nextReviewAt: at(-1), fsrsLapses: 1, fsrsState: 2 }),
    word(8, { lastReviewedAt: at(-20), nextReviewAt: at(-1), fsrsLapses: 2, fsrsState: 2 }),
    word(9, { lastReviewedAt: at(0, 9), nextReviewAt: at(0, 9), fsrsState: 3, fsrsLapses: 1 }),
  ];
  assert.deepEqual(customStudy(ws, 'new', 2, now, new Set([1])).map((w) => w.id), [2, 3]);
  assert.deepEqual(customStudy(ws, 'new', 0, now).map((w) => w.id), []);
  // 4 is due in 2 days, 5 in 5, 6 today (already in today's plan, not "ahead")
  assert.deepEqual(customStudy(ws, 'ahead', 3, now).map((w) => w.id), [4]);
  assert.deepEqual(customStudy(ws, 'ahead', 7, now).map((w) => w.id), [4, 5]);
  assert.deepEqual(customStudy(ws, 'forgotten', 3, now).map((w) => w.id), [9, 7]);
  assert.deepEqual(customStudy(ws, 'forgotten', 30, now).map((w) => w.id), [9, 7, 8]);
});
