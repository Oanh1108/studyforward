import { describe, expect, it } from 'vitest';
import { applyCard, preview, review, type ScheduledWord } from './fsrs-scheduler.js';

const fresh = (): ScheduledWord & { status: string; intervalDays: number } => ({
  fsrsState: 0, fsrsDifficulty: 0, fsrsStability: 0, fsrsReps: 0, fsrsLapses: 0,
  fsrsElapsedDays: 0, fsrsScheduledDays: 0, fsrsLearningSteps: 0,
  lastReviewedAt: null, nextReviewAt: null, status: 'new', intervalDays: 1,
});

const minutes = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 60000);
const T0 = new Date('2026-12-28T10:00:00Z');

/** Answers the word and keeps the result, as the service does. */
function answer(word: ReturnType<typeof fresh>, rating: number, at: Date) {
  applyCard(word, review(word, rating, at), at);
  return word;
}

describe('learning steps, like Anki', () => {
  it('a new word forgotten comes back in a minute, not tomorrow', () => {
    const w = answer(fresh(), 1, T0);
    expect(w.fsrsState).toBe(1); // Learning
    expect(minutes(w.nextReviewAt!, T0)).toBe(1);
    expect(w.status).toBe('learning');
  });

  it('Good moves through 1m and 10m, then graduates to days', () => {
    const w = answer(fresh(), 3, T0);
    expect(w.fsrsState).toBe(1);
    expect(minutes(w.nextReviewAt!, T0)).toBe(10);
    expect(w.fsrsLearningSteps).toBe(1);

    const later = w.nextReviewAt!;
    answer(w, 3, later);
    expect(w.fsrsState).toBe(2); // Review
    expect(w.fsrsScheduledDays).toBeGreaterThanOrEqual(1);
  });

  it('keeps the step it is at: answering Good twice in a row does not start over', () => {
    const w = answer(fresh(), 3, T0);
    const step = w.fsrsLearningSteps;
    expect(step).toBe(1);
    // stored and read back, as it is between two requests
    const stored = { ...w };
    answer(stored, 3, stored.nextReviewAt!);
    expect(stored.fsrsState).toBe(2);
  });

  it('Easy on a new word graduates it at once', () => {
    const w = answer(fresh(), 4, T0);
    expect(w.fsrsState).toBe(2);
    expect(w.fsrsScheduledDays).toBeGreaterThanOrEqual(4);
  });

  it('a review word forgotten goes to relearning for 10 minutes', () => {
    const w = answer(answer(fresh(), 4, T0), 1, new Date(T0.getTime() + 8 * 86400000));
    expect(w.fsrsState).toBe(3); // Relearning
    expect(minutes(w.nextReviewAt!, new Date(T0.getTime() + 8 * 86400000))).toBe(10);
    expect(w.fsrsLapses).toBe(1);
    expect(w.status).toBe('learning');
  });

  it('a word becomes mastered once its interval reaches 21 days', () => {
    let w = answer(fresh(), 4, T0);
    let at = new Date(w.nextReviewAt!);
    for (let i = 0; i < 6 && w.status !== 'mastered'; i++) {
      answer(w, 4, at);
      at = new Date(w.nextReviewAt!);
    }
    expect(w.status).toBe('mastered');
    expect(w.fsrsScheduledDays).toBeGreaterThanOrEqual(21);
  });
});

describe('the intervals shown before answering', () => {
  it('match exactly what each answer then schedules', () => {
    const w = fresh();
    const shown = preview(w, T0);
    (['again', 'hard', 'good', 'easy'] as const).forEach((key, i) => {
      const done = answer({ ...fresh() }, i + 1, T0);
      expect(done.nextReviewAt!.getTime()).toBe(shown[key].due.getTime());
    });
  });

  it('a new word offers 1m / 6m / 10m / days', () => {
    const shown = preview(fresh(), T0);
    expect(minutes(shown.again.due, T0)).toBe(1);
    expect(minutes(shown.hard.due, T0)).toBe(6);
    expect(minutes(shown.good.due, T0)).toBe(10);
    expect(shown.easy.scheduledDays).toBeGreaterThanOrEqual(4);
  });

  it('does not change the word', () => {
    const w = fresh();
    preview(w, T0);
    expect(w).toEqual(fresh());
  });
});
