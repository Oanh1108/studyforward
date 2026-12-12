/** The rules of stars and hunger, kept free of the database so they can be tested on their own. */

/** Minutes of real study that earn one star. */
export const MINUTES_PER_STAR = 5;
/** Extra stars for the first study of a day once the streak has reached STREAK_BONUS_FROM days. */
export const STREAK_BONUS_FROM = 3;
export const STREAK_BONUS_STARS = 2;

export interface StarWallet {
  stars?: number | null;
  /** Minutes studied since the last whole star, 0 to MINUTES_PER_STAR - 1. */
  starMinutes?: number | null;
}

/** Adds the stars `minutes` of study are worth, carrying the leftover minutes. Returns how many stars were earned. */
export function creditStars(wallet: StarWallet, minutes: number): number {
  const add = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  const total = (wallet.starMinutes || 0) + add;
  const earned = Math.floor(total / MINUTES_PER_STAR);
  wallet.starMinutes = total % MINUTES_PER_STAR;
  wallet.stars = (wallet.stars || 0) + earned;
  return earned;
}

/** Bonus for the first study of a new day, for learners on a streak. `streakDays` counts today. */
export function streakBonus(streakDays: number, isFirstStudyToday: boolean): number {
  return isFirstStudyToday && streakDays >= STREAK_BONUS_FROM ? STREAK_BONUS_STARS : 0;
}

/** Fullness points lost per hour: from 100 to empty in a little over a day, so one meal a day keeps them happy. */
export const FULLNESS_LOSS_PER_HOUR = 3;
export const MAX_FULLNESS = 100;

export type Mood = 'happy' | 'ok' | 'hungry';

/** Fullness now, from what was stored and when. Hunger is only ever worked out when asked for: there is no timer. */
export function currentFullness(stored: number, storedAt: Date | null | undefined, now: Date = new Date()): number {
  const base = Number.isFinite(stored) ? stored : MAX_FULLNESS;
  if (!storedAt) return clampFullness(base);
  const hours = Math.max(0, (now.getTime() - storedAt.getTime()) / 3_600_000);
  return clampFullness(base - hours * FULLNESS_LOSS_PER_HOUR);
}

export const clampFullness = (value: number): number => Math.min(MAX_FULLNESS, Math.max(0, Math.round(value)));

/** Hungry beings are only sad: nothing is lost, and a meal brings them back. */
export function moodFor(fullness: number): Mood {
  if (fullness >= 60) return 'happy';
  if (fullness >= 25) return 'ok';
  return 'hungry';
}
