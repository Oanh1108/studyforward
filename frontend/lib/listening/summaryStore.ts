/**
 * What "listen and summarize" is in the middle of. It lives outside the screen, so switching tabs (which removes the
 * screen) loses nothing, and an answer arriving late still has somewhere to go.
 */
import type { SummaryEvaluation } from '../mediaApi.ts';
import type { Clip } from './summary.ts';

export interface SavedSummary {
  source: 'toeic' | 'youtube' | 'audio';
  /** 0 = not chosen yet: the screen shows the newest. */
  year: number;
  testNumber: number;
  part: 3 | 4;
  itemIndex: number;
  link: string;
  videoId: string | null;
  clips: Clip[];
  clipIndex: number;
  pasted: string;
  language: 'vi' | 'en';
  /** By lesson key. */
  drafts: Record<string, string>;
  results: Record<string, SummaryEvaluation>;
}

export const EMPTY_SUMMARY: SavedSummary = {
  source: 'toeic', year: 0, testNumber: 0, part: 3, itemIndex: 0,
  link: '', videoId: null, clips: [], clipIndex: 0, pasted: '', language: 'vi', drafts: {}, results: {},
};

/** The "dictation:" prefix makes signing in as someone else drop it (see lib/dictation/tabOwner.ts). */
export const SUMMARY_KEY = 'dictation:summary';

const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const entries = <T>(v: unknown, usable: (x: unknown) => x is T) =>
  Object.fromEntries(Object.entries(record(v)).filter((e): e is [string, T] => usable(e[1])));

const isText = (v: unknown): v is string => typeof v === 'string';
const isResult = (v: unknown): v is SummaryEvaluation => {
  const r = record(v);
  return typeof r.score === 'number' && typeof r.verdict === 'string' && Array.isArray(r.coveredPoints) && Array.isArray(r.missedPoints);
};
const isClip = (v: unknown) => {
  const c = record(v);
  return typeof c.start === 'number' && typeof c.end === 'number' && Array.isArray(c.lines) && c.lines.every((l) => isText(record(l).text));
};

/** Whatever was saved, an old or damaged shape included, becomes a usable state. */
export function sanitizeSummary(raw: unknown): SavedSummary {
  const s = record(raw);
  const count = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
  return {
    source: s.source === 'youtube' || s.source === 'audio' ? s.source : 'toeic',
    year: count(s.year),
    testNumber: count(s.testNumber),
    part: s.part === 4 ? 4 : 3,
    itemIndex: count(s.itemIndex),
    link: isText(s.link) ? s.link : '',
    videoId: isText(s.videoId) ? s.videoId : null,
    clips: Array.isArray(s.clips) && s.clips.every(isClip) ? (s.clips as Clip[]) : [],
    clipIndex: count(s.clipIndex),
    pasted: isText(s.pasted) ? s.pasted : '',
    language: s.language === 'en' ? 'en' : 'vi',
    drafts: entries(s.drafts, isText),
    results: entries(s.results, isResult),
  };
}

export interface Store<T> {
  get(): T;
  set(change: (now: T) => Partial<T>): void;
  subscribe(listener: () => void): () => void;
}

const listeners = () => {
  const all = new Set<() => void>();
  return {
    subscribe: (listener: () => void) => {
      all.add(listener);
      return () => void all.delete(listener);
    },
    notify: () => all.forEach((l) => l()),
  };
};

interface TabStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Kept in the browser tab, so a reload brings it back too. */
export function summaryStore(storage: () => TabStorage): Store<SavedSummary> {
  const { subscribe, notify } = listeners();
  let cache: { raw: string | null; value: SavedSummary } = { raw: null, value: EMPTY_SUMMARY };

  const get = () => {
    let raw: string | null;
    try {
      raw = storage().getItem(SUMMARY_KEY);
    } catch {
      return cache.value; // storage blocked: memory only
    }
    if (raw !== cache.raw) {
      let value = EMPTY_SUMMARY;
      try {
        if (raw !== null) value = sanitizeSummary(JSON.parse(raw));
      } catch {
        // not JSON: start over
      }
      cache = { raw, value };
    }
    return cache.value;
  };

  return {
    get,
    subscribe,
    set(change) {
      const now = get();
      const value = { ...now, ...change(now) };
      try {
        const raw = JSON.stringify(value);
        storage().setItem(SUMMARY_KEY, raw);
        cache = { raw, value };
      } catch {
        cache = { raw: cache.raw, value }; // full or blocked: still works until the page is left
      }
      notify();
    },
  };
}

/** Kept in memory only (a chosen file, requests still running). Empties itself when the account changes. */
export function memoryStore<T>(empty: T, owner: () => string): Store<T> {
  const { subscribe, notify } = listeners();
  let held = { owner: '', value: empty };
  const get = () => {
    const who = owner();
    if (held.owner !== who) held = { owner: who, value: empty };
    return held.value;
  };
  return {
    get,
    subscribe,
    set(change) {
      const now = get();
      held = { owner: held.owner, value: { ...now, ...change(now) } };
      notify();
    },
  };
}
