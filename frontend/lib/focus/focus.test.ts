import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, candleLeft, cupLevel, isMode, msToNextStation, placesFor, trainPosition } from './modes.ts';
import { clearRun, elapsedMs, formatClock, isFinished, loadRun, minutesDone, parseRun, pause, progressOf, remainingMs, resume, saveRun, startRun, adoptOldFlight } from './timer.ts';
import { minutesByMode, streakDays, todayMinutes } from './stats.ts';
import {
  DEFAULT_CHILL_TRACKS,
  loadChillTracks,
  loadChillVolume,
  loadSelectedChillId,
  parseCustomSource,
  saveChillTracks,
  saveChillVolume,
  saveSelectedChillId,
} from './chillMusic.ts';

const MIN = 60_000;

test('a run counts only the time it was running, never more than planned', () => {
  let run = startRun('train', 25, 1_000_000);
  assert.equal(elapsedMs(run, 1_000_000 + 10 * MIN), 10 * MIN);
  run = pause(run, 1_000_000 + 10 * MIN);
  assert.equal(elapsedMs(run, 1_000_000 + 40 * MIN), 10 * MIN, 'time paused does not count');
  run = resume(run, 1_000_000 + 40 * MIN);
  assert.equal(elapsedMs(run, 1_000_000 + 45 * MIN), 15 * MIN);
  assert.equal(isFinished(run, 1_000_000 + 55 * MIN), true);
  assert.equal(elapsedMs(run, 1_000_000 + 999 * MIN), 25 * MIN, 'capped at the planned time');
  assert.equal(minutesDone(run, 1_000_000 + 999 * MIN), 25);
});

test('pausing twice or resuming a running run changes nothing', () => {
  const run = startRun('cafe', 15, 5_000_000);
  assert.deepEqual(resume(run, 5_100_000), run);
  const paused = pause(run, 5_100_000);
  assert.deepEqual(pause(paused, 5_900_000), paused);
});

test('progress and remaining time agree', () => {
  const run = startRun('library', 60, 2_000_000);
  assert.equal(progressOf(run, 2_000_000 + 30 * MIN), 0.5);
  assert.equal(remainingMs(run, 2_000_000 + 30 * MIN), 30 * MIN);
});

test('a run is between 1 and 600 minutes', () => {
  assert.equal(startRun('train', 0, 1).durationMs, MIN);
  assert.equal(startRun('train', 99999, 1).durationMs, 600 * MIN);
});

test('the clock reads mm:ss, with hours when there are some', () => {
  assert.equal(formatClock(24 * MIN + 38_000), '24:38');
  assert.equal(formatClock(65 * MIN), '1:05:00');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(-5), '00:00');
  assert.equal(formatClock(1), '00:01', 'a started second still shows');
});

test('only a well-formed run is read back from storage', () => {
  const good = startRun('cafe', 25, 1_700_000_000_000, 'Part 7');
  assert.deepEqual(parseRun(JSON.parse(JSON.stringify(good))), good);
  for (const bad of [null, 'x', {}, { ...good, mode: 'spaceship' }, { ...good, durationMs: 5 }, { ...good, durationMs: 1e12 }, { ...good, startedAt: 'now' }, { ...good, pausedMs: -1 }, { ...good, pausedAt: 'x' }]) {
    assert.equal(parseRun(bad), null, JSON.stringify(bad));
  }
});

test('a saved run is kept per account and can be cleared', () => {
  const data: Record<string, string> = {};
  const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), removeItem: (k: string) => void delete data[k] };
  const run = startRun('train', 45, 1_700_000_000_000);
  saveRun(storage, 'u7', run);
  assert.deepEqual(loadRun(storage, 'u7'), run);
  assert.equal(loadRun(storage, 'u8'), null);
  clearRun(storage, 'u7');
  assert.equal(loadRun(storage, 'u7'), null);
  data['focus:run:v1:u9'] = '{not json';
  assert.equal(loadRun(storage, 'u9'), null);
});

test('the train passes the stations in order and tells how far the next one is', () => {
  assert.equal(trainPosition(0).from.name, 'Hà Nội');
  assert.equal(trainPosition(0).next.name, 'Vinh');
  assert.equal(trainPosition(0.3).from.name, 'Vinh');
  assert.equal(trainPosition(0.3).next.name, 'Huế');
  assert.equal(trainPosition(0.99).next.name, 'Sài Gòn');
  const end = trainPosition(1);
  assert.equal(end.reached, STATIONS.length);
  assert.equal(end.next.name, 'Sài Gòn');
  assert.equal(trainPosition(-5).from.name, 'Hà Nội');
  assert.equal(trainPosition(NaN).reached, 1);
  assert.ok(Math.abs(trainPosition(0.11).leg - 0.5) < 1e-9);
  // 60 minutes: Vinh is at 22%, so 13.2 minutes from the start
  assert.equal(msToNextStation(0, 60 * MIN), Math.round(0.22 * 60 * MIN));
  assert.equal(msToNextStation(1, 60 * MIN), 0);
});

test('the cup fills and the candle burns down, within bounds', () => {
  assert.ok(cupLevel(0) > 0 && cupLevel(0) < 0.1);
  assert.equal(cupLevel(1), 1);
  assert.equal(cupLevel(5), 1);
  assert.ok(candleLeft(0) === 1 && candleLeft(1) > 0.1 && candleLeft(1) < 0.2);
});

test('only the five places are known', () => {
  for (const id of ['flight', 'train', 'cafe', 'library', 'free']) assert.equal(isMode(id), true);
  for (const id of ['', 'spaceship', null, 3]) assert.equal(isMode(id), false);
});

test('stats: today, streak and minutes by place', () => {
  const now = new Date(2026, 11, 9, 15, 0);
  const at = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString();
  const rows = [
    { mode: 'train', actualMinutes: 25, createdAt: at(9) },
    { mode: 'cafe', actualMinutes: 20, createdAt: at(9, 8) },
    { mode: null, actualMinutes: 30, createdAt: at(8) },
    { mode: 'library', actualMinutes: 45, createdAt: at(7) },
    { mode: 'train', actualMinutes: 50, createdAt: at(4) },
    { mode: 'spaceship', actualMinutes: 5, createdAt: at(9) },
  ];
  assert.equal(todayMinutes(rows, now), 50);
  assert.equal(streakDays(rows, now), 3);
  assert.deepEqual(minutesByMode(rows), { flight: 35, train: 75, cafe: 20, library: 45, free: 0 });
});

test('the streak is kept while today is still empty, and ends after a missed day', () => {
  const now = new Date(2026, 11, 9, 9, 0);
  const at = (d: number) => new Date(2026, 11, d, 10).toISOString();
  assert.equal(streakDays([{ actualMinutes: 10, createdAt: at(8) }, { actualMinutes: 10, createdAt: at(7) }], now), 2);
  assert.equal(streakDays([{ actualMinutes: 10, createdAt: at(7) }], now), 0);
  assert.equal(streakDays([], now), 0);
  assert.equal(streakDays([{ actualMinutes: 0, createdAt: at(9) }], now), 0, 'a session left at once does not count');
});

test('the logbook names where the session began and got to', () => {
  assert.deepEqual(placesFor('train', 0.5, ''), { departure: 'Hà Nội', destination: 'Huế' });
  assert.deepEqual(placesFor('train', 1, 'x'), { departure: 'Hà Nội', destination: 'Sài Gòn' });
  assert.equal(placesFor('train', 0.1, '').destination, 'Hà Nội');
  assert.deepEqual(placesFor('cafe', 0.2, ' Part 7 '), { departure: 'Quán cà phê', destination: 'Part 7' });
  assert.deepEqual(placesFor('cafe', 0.2, ''), { departure: 'Quán cà phê', destination: 'Ly cà phê' });
  assert.equal(placesFor('library', 1, '').departure, 'Thư viện đêm');
});

test('chill music: tracks, selection and volume persist per account', () => {
  const data: Record<string, string> = {};
  const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };

  const initial = loadChillTracks(storage, 'u1');
  assert.equal(initial.length, DEFAULT_CHILL_TRACKS.length);
  assert.equal(loadSelectedChillId(storage, 'u1', initial), DEFAULT_CHILL_TRACKS[0].id);
  assert.equal(loadChillVolume(storage, 'u1'), 0.45);

  const custom = [...initial, { id: 'u1-yt', name: 'Lofi Study', kind: 'youtube' as const, src: 'jfKfPfyJRdk' }];
  saveChillTracks(storage, 'u1', custom);
  saveSelectedChillId(storage, 'u1', 'u1-yt');
  saveChillVolume(storage, 'u1', 0.8);

  const reloaded = loadChillTracks(storage, 'u1');
  assert.equal(reloaded.length, DEFAULT_CHILL_TRACKS.length + 1);
  assert.equal(loadSelectedChillId(storage, 'u1', reloaded), 'u1-yt');
  assert.equal(loadChillVolume(storage, 'u1'), 0.8);
  assert.equal(loadChillTracks(storage, 'u2').length, DEFAULT_CHILL_TRACKS.length);
  assert.equal(parseCustomSource('youtube', 'https://www.youtube.com/watch?v=jfKfPfyJRdk'), 'jfKfPfyJRdk');
  assert.equal(parseCustomSource('url', 'https://example.com/chill.mp3'), 'https://example.com/chill.mp3');
  assert.equal(parseCustomSource('url', 'ftp://bad.com/a.mp3'), null);
});

test('the flight is measured in legs flown, like the train in stations', () => {
  assert.deepEqual(placesFor('flight', 0.5, 'Part 7'), { departure: 'Cất cánh', destination: 'Chặng 2' });
  assert.equal(placesFor('flight', 1, '').destination, 'Hạ cánh');
});

test('a flight left running in the old screen is carried over once', () => {
  const store = new Map([['sf_focus_session', JSON.stringify({ startTime: 1000, targetMinutes: 25, pauseTime: 61_000, totalPausedMs: 0, status: 'paused', topic: 'Part 5' })]]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  adoptOldFlight(storage, 'me');
  assert.deepEqual(loadRun(storage, 'me'), { mode: 'flight', label: 'Part 5', startedAt: 1000, durationMs: 25 * 60_000, pausedAt: 61_000, pausedMs: 0 });
  assert.equal(store.has('sf_focus_session'), false);
});
