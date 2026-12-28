import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';

/**
 * How a word is brought back, the way Anki does it: a new word goes through short learning steps (minutes), and only
 * once it is answered well at the last step does it "graduate" to day-based review. A word forgotten during review
 * goes through the relearning step first.
 */
export const LEARNING_STEPS = ['1m', '10m'] as const;
export const RELEARNING_STEPS = ['10m'] as const;

// No fuzz: the intervals shown on the buttons before answering must be exactly what the answer then schedules.
const scheduler = fsrs({
  enable_short_term: true,
  enable_fuzz: false,
  request_retention: 0.9,
  maximum_interval: 36500,
  learning_steps: [...LEARNING_STEPS],
  relearning_steps: [...RELEARNING_STEPS],
});

/** The fields of a stored word that hold its schedule. */
export interface ScheduledWord {
  fsrsState: number;
  fsrsDifficulty: number;
  fsrsStability: number;
  fsrsReps: number;
  fsrsLapses: number;
  fsrsElapsedDays: number;
  fsrsScheduledDays: number;
  fsrsLearningSteps: number;
  lastReviewedAt: Date | null;
  nextReviewAt: Date | null;
}

export type WordStatus = 'new' | 'learning' | 'mastered';

/** A review this many days apart counts as learnt (Anki calls such cards "mature"). */
export const MASTERED_AT_DAYS = 21;

/** 1 = Again, 2 = Hard, 3 = Good, 4 = Easy; anything else is taken as Good. */
export function gradeOf(rating: number): Grade {
  if (rating === 1) return Rating.Again;
  if (rating === 2) return Rating.Hard;
  if (rating === 4) return Rating.Easy;
  return Rating.Good;
}

export function cardOf(word: ScheduledWord, now: Date): Card {
  if (word.fsrsReps > 0 || word.fsrsState !== 0) {
    return {
      due: word.nextReviewAt ?? now,
      stability: word.fsrsStability || 0,
      difficulty: word.fsrsDifficulty || 0,
      elapsed_days: word.fsrsElapsedDays || 0,
      scheduled_days: word.fsrsScheduledDays || 0,
      reps: word.fsrsReps || 0,
      lapses: word.fsrsLapses || 0,
      state: word.fsrsState as State,
      last_review: word.lastReviewedAt ?? undefined,
      learning_steps: word.fsrsLearningSteps || 0,
    };
  }
  return createEmptyCard(now);
}

export function statusOf(card: Card): WordStatus {
  if (card.state === State.New) return 'new';
  if (card.state === State.Review && card.scheduled_days >= MASTERED_AT_DAYS) return 'mastered';
  return 'learning';
}

/** New, in its minute steps, or due now: the words an answer given while practising may move. */
export function isOnSchedule(word: ScheduledWord, now: Date): boolean {
  if (word.fsrsReps === 0 && word.fsrsState === 0) return true;
  if (word.fsrsState === State.Learning || word.fsrsState === State.Relearning) return true;
  return !word.nextReviewAt || word.nextReviewAt.getTime() <= now.getTime();
}

/** The schedule after one answer. */
export function review(word: ScheduledWord, rating: number, now: Date): Card {
  return scheduler.next(cardOf(word, now), now, gradeOf(rating)).card;
}

export interface Outcome {
  /** When the word is due again. */
  due: Date;
  /** Whole days until then; 0 while it is still in a learning step. */
  scheduledDays: number;
  state: number;
}

/** What each of the four answers would do, for the buttons shown before the learner answers. */
export function preview(word: ScheduledWord, now: Date): Record<'again' | 'hard' | 'good' | 'easy', Outcome> {
  const next = (rating: number): Outcome => {
    const card = review(word, rating, now);
    return { due: card.due, scheduledDays: card.scheduled_days, state: card.state };
  };
  return { again: next(1), hard: next(2), good: next(3), easy: next(4) };
}

/** Writes a card back onto the stored word. */
export function applyCard(word: ScheduledWord & { status: string; intervalDays: number }, card: Card, now: Date): void {
  word.fsrsState = card.state;
  word.fsrsDifficulty = card.difficulty;
  word.fsrsStability = card.stability;
  word.fsrsReps = card.reps;
  word.fsrsLapses = card.lapses;
  word.fsrsElapsedDays = card.elapsed_days;
  word.fsrsScheduledDays = card.scheduled_days;
  word.fsrsLearningSteps = card.learning_steps;
  word.lastReviewedAt = card.last_review ?? now;
  word.nextReviewAt = card.due;
  word.intervalDays = card.scheduled_days;
  word.status = statusOf(card);
}

/** A word's schedule as plain data, so an answer can be taken back. */
export interface ScheduleSnapshot {
  fsrsState: number;
  fsrsDifficulty: number;
  fsrsStability: number;
  fsrsReps: number;
  fsrsLapses: number;
  fsrsElapsedDays: number;
  fsrsScheduledDays: number;
  fsrsLearningSteps: number;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  stage: number;
  status: WordStatus;
  intervalDays: number;
}

type Stored = ScheduledWord & { stage: number; status: string; intervalDays: number };

export function snapshotOf(word: Stored): ScheduleSnapshot {
  return {
    fsrsState: word.fsrsState,
    fsrsDifficulty: word.fsrsDifficulty,
    fsrsStability: word.fsrsStability,
    fsrsReps: word.fsrsReps,
    fsrsLapses: word.fsrsLapses,
    fsrsElapsedDays: word.fsrsElapsedDays,
    fsrsScheduledDays: word.fsrsScheduledDays,
    fsrsLearningSteps: word.fsrsLearningSteps,
    lastReviewedAt: word.lastReviewedAt ? new Date(word.lastReviewedAt).toISOString() : null,
    nextReviewAt: word.nextReviewAt ? new Date(word.nextReviewAt).toISOString() : null,
    stage: word.stage,
    status: word.status as WordStatus,
    intervalDays: word.intervalDays,
  };
}

const finite = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const date = (v: unknown): Date | null | undefined => {
  if (v === null) return null;
  if (typeof v !== 'string') return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** Checks what a client sent back as a snapshot; null when any field is missing or out of range. */
export function readSnapshot(raw: unknown): ScheduleSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const ok =
    finite(s.fsrsState, 0, 3) &&
    finite(s.fsrsDifficulty, 0, 100) &&
    finite(s.fsrsStability, 0, 1e6) &&
    finite(s.fsrsReps, 0, 1e6) &&
    finite(s.fsrsLapses, 0, 1e6) &&
    finite(s.fsrsElapsedDays, 0, 1e6) &&
    finite(s.fsrsScheduledDays, 0, 1e6) &&
    finite(s.fsrsLearningSteps, 0, 100) &&
    finite(s.stage, 0, 6) &&
    finite(s.intervalDays, 0, 1e6) &&
    (s.status === 'new' || s.status === 'learning' || s.status === 'mastered') &&
    date(s.lastReviewedAt) !== undefined &&
    date(s.nextReviewAt) !== undefined;
  return ok ? (s as unknown as ScheduleSnapshot) : null;
}

/** Puts a snapshot back onto the stored word. */
export function restoreSnapshot(word: Stored, snap: ScheduleSnapshot): void {
  word.fsrsState = snap.fsrsState;
  word.fsrsDifficulty = snap.fsrsDifficulty;
  word.fsrsStability = snap.fsrsStability;
  word.fsrsReps = snap.fsrsReps;
  word.fsrsLapses = snap.fsrsLapses;
  word.fsrsElapsedDays = snap.fsrsElapsedDays;
  word.fsrsScheduledDays = snap.fsrsScheduledDays;
  word.fsrsLearningSteps = snap.fsrsLearningSteps;
  word.lastReviewedAt = date(snap.lastReviewedAt) ?? null;
  word.nextReviewAt = date(snap.nextReviewAt) ?? null;
  word.stage = snap.stage;
  word.status = snap.status;
  word.intervalDays = snap.intervalDays;
}
