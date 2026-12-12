import type { TranscriptSegment } from './youtubeUtils.ts';
import { isSplit, splitSegments, type Split } from './listening/split.ts';

export type YouTubeLessonMode = 'setup' | 'practice' | 'result';
export type YouTubePracticeType = 'dictation' | 'shadowing';

/** The title used when neither the learner nor the video gave one. */
export const DEFAULT_TITLE = 'YouTube Practice';

/** Sentence number -> score (0-100). In shadowing the learner rates it: 100 good, 0 hard. */
export type LessonResults = Record<number, number>;

/** What is kept so a reload brings the YouTube lesson back where it was. */
export interface SavedYouTubeLesson {
  practiceType: YouTubePracticeType;
  videoUrl: string;
  videoId: string | null;
  /** Subtitles pasted by hand; empty when they are fetched automatically. */
  rawTranscript: string;
  /** The sentences being practised: `source` split the way the learner chose. */
  segments: TranscriptSegment[];
  /** The captions as they came, which is what gets saved to the account. */
  source: TranscriptSegment[];
  split: Split;
  lessonTitle: string;
  mode: YouTubeLessonMode;
  /** Which sentences this run goes through: all of them, or only the ones being redone. */
  queue: number[];
  position: number;
  results: LessonResults;
  /** Sentence number -> what was typed. */
  answers: Record<number, string>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function toWords(raw: unknown): [number, string][] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const words = raw.filter((w): w is [number, string] => Array.isArray(w) && typeof w[0] === 'number' && Number.isFinite(w[0]) && typeof w[1] === 'string' && !!w[1]);
  return words.length ? words.map((w) => [w[0], w[1]]) : undefined;
}

/**
 * Sentences from anywhere (the server, a saved lesson, this tab) in one shape. The server sends no ids, so they are
 * given here; entries without text or times are dropped.
 */
export function toLessonSegments(raw: unknown): TranscriptSegment[] {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (s): s is Record<string, unknown> =>
        isObject(s) && typeof s.text === 'string' && !!s.text.trim() && typeof s.startTime === 'number' && typeof s.endTime === 'number',
    )
    .map((s, i) => {
      const words = toWords(s.words);
      return { id: `seg-${i}`, startTime: s.startTime as number, endTime: s.endTime as number, text: s.text as string, ...(words ? { words } : {}) };
    });
}

const allOf = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Keeps only sentence numbers and scores that fit a lesson of `count` sentences. */
export function cleanResults(raw: unknown, count: number): LessonResults {
  const out: LessonResults = {};
  if (!isObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const i = Number(key);
    if (Number.isInteger(i) && i >= 0 && i < count && typeof value === 'number') out[i] = Math.max(0, Math.min(100, Math.round(value)));
  }
  return out;
}

/** How many answered sentences were fully right. */
export function tally(results: LessonResults): { correct: number; total: number } {
  const scores = Object.values(results);
  return { correct: scores.filter((s) => s >= 100).length, total: scores.length };
}

/** Where to carry on: the first sentence without a result, or the start when all have one. */
export function resumePosition(results: LessonResults, count: number): number {
  const next = allOf(count).find((i) => results[i] === undefined);
  return next ?? 0;
}

/** Returns a usable saved lesson, or undefined. A lesson that is running but has lost its video or sentences goes back to setup. */
export function sanitizeYouTubeLesson(raw: unknown, fallbackType: YouTubePracticeType): SavedYouTubeLesson | undefined {
  if (!isObject(raw)) return undefined;
  const split: Split = isSplit(raw.split) ? raw.split : 'short';
  // lessons kept before there was a choice were never split
  const kept = toLessonSegments(raw.source);
  const source = kept.length ? kept : toLessonSegments(raw.segments);
  const segments = splitSegments(source, split);
  const videoId = typeof raw.videoId === 'string' && raw.videoId ? raw.videoId : null;
  const wanted: YouTubeLessonMode = raw.mode === 'practice' || raw.mode === 'result' ? raw.mode : 'setup';
  const mode: YouTubeLessonMode = wanted !== 'setup' && (!videoId || segments.length === 0) ? 'setup' : wanted;
  const queued = Array.isArray(raw.queue) ? raw.queue.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < segments.length) : [];
  const queue = queued.length ? queued : allOf(segments.length);
  const position = typeof raw.position === 'number' ? Math.floor(raw.position) : 0;
  return {
    practiceType: raw.practiceType === 'dictation' || raw.practiceType === 'shadowing' ? raw.practiceType : fallbackType,
    videoUrl: typeof raw.videoUrl === 'string' ? raw.videoUrl : '',
    videoId,
    rawTranscript: typeof raw.rawTranscript === 'string' ? raw.rawTranscript : '',
    segments,
    source,
    split,
    lessonTitle: typeof raw.lessonTitle === 'string' ? raw.lessonTitle : '',
    mode,
    queue,
    position: queue.length ? Math.min(Math.max(position, 0), queue.length - 1) : 0,
    results: cleanResults(raw.results, segments.length),
    answers: isObject(raw.answers)
      ? (Object.fromEntries(Object.entries(raw.answers).filter(([, v]) => typeof v === 'string')) as Record<number, string>)
      : {},
  };
}

/** A lesson's unfinished run, kept per account and video so it can be picked up another day. */
const runKey = (owner: string, videoId: string) => `dictation:youtube-run:${owner}:${videoId}`;

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const answersKey = (owner: string, videoId: string) => `dictation:youtube-answers:${owner}:${videoId}`;

/** `answers` is what was typed, kept with the scores so the result screen can still mark the mistakes another day. */
export function saveRun(storage: Storage, owner: string, videoId: string, results: LessonResults, answers: Record<number, string> = {}): void {
  try {
    if (Object.keys(results).length === 0) storage.removeItem(runKey(owner, videoId));
    else storage.setItem(runKey(owner, videoId), JSON.stringify(results));
    const typed = Object.entries(answers).filter(([i]) => results[Number(i)] !== undefined);
    if (typed.length === 0) storage.removeItem(answersKey(owner, videoId));
    else storage.setItem(answersKey(owner, videoId), JSON.stringify(Object.fromEntries(typed)));
  } catch {
    // Storage blocked or full: the lesson just starts over next time.
  }
}

export function loadRun(storage: Storage, owner: string, videoId: string, count: number): LessonResults {
  try {
    return cleanResults(JSON.parse(storage.getItem(runKey(owner, videoId)) ?? 'null'), count);
  } catch {
    return {};
  }
}

/** What was typed for the sentences that still have a score in `results`. */
export function loadAnswers(storage: Storage, owner: string, videoId: string, results: LessonResults): Record<number, string> {
  try {
    const raw: unknown = JSON.parse(storage.getItem(answersKey(owner, videoId)) ?? 'null');
    if (!isObject(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([i, v]) => results[Number(i)] !== undefined && typeof v === 'string')) as Record<number, string>;
  } catch {
    return {};
  }
}
