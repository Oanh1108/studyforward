import { describe, expect, it } from 'vitest';
import { CHARACTER_PRESETS, CLOTHES, FOODS, OUTFIT_SLOTS, PETS, PET_KINDS } from './companion.catalog.js';
import { MINUTES_PER_STAR, STREAK_BONUS_STARS, creditStars, currentFullness, moodFor, streakBonus } from './companion.logic.js';

describe('creditStars', () => {
  it('turns every full block of minutes into a star and keeps the rest', () => {
    const wallet = { stars: 0, starMinutes: 0 };
    expect(creditStars(wallet, 3)).toBe(0);
    expect(wallet).toEqual({ stars: 0, starMinutes: 3 });
    expect(creditStars(wallet, 3)).toBe(1);
    expect(wallet).toEqual({ stars: 1, starMinutes: 1 });
  });

  it('pays several stars for a long session', () => {
    const wallet = { stars: 2, starMinutes: 4 };
    expect(creditStars(wallet, 2 * MINUTES_PER_STAR + 1)).toBe(3);
    expect(wallet).toEqual({ stars: 5, starMinutes: 0 });
  });

  it('copes with a new account whose counters are empty', () => {
    const wallet: { stars?: number | null; starMinutes?: number | null } = { stars: null, starMinutes: undefined };
    creditStars(wallet, MINUTES_PER_STAR);
    expect(wallet).toEqual({ stars: 1, starMinutes: 0 });
  });

  it('ignores negative, fractional and non-numeric minutes', () => {
    const wallet = { stars: 1, starMinutes: 2 };
    expect(creditStars(wallet, -50)).toBe(0);
    expect(creditStars(wallet, Number.NaN)).toBe(0);
    expect(creditStars(wallet, 0.9)).toBe(0);
    expect(wallet).toEqual({ stars: 1, starMinutes: 2 });
  });
});

describe('streakBonus', () => {
  it('only rewards the first study of a day, and only on a streak', () => {
    expect(streakBonus(3, true)).toBe(STREAK_BONUS_STARS);
    expect(streakBonus(10, true)).toBe(STREAK_BONUS_STARS);
    expect(streakBonus(2, true)).toBe(0);
    expect(streakBonus(10, false)).toBe(0);
  });
});

describe('currentFullness', () => {
  const at = new Date('2026-12-11T00:00:00Z');
  const later = (hours: number) => new Date(at.getTime() + hours * 3_600_000);

  it('drops with time and never below zero', () => {
    expect(currentFullness(100, at, later(0))).toBe(100);
    expect(currentFullness(100, at, later(10))).toBe(70);
    expect(currentFullness(100, at, later(500))).toBe(0);
  });

  it('is not fooled by a clock that moved backwards', () => {
    expect(currentFullness(80, at, new Date(at.getTime() - 3_600_000))).toBe(80);
  });

  it('never goes above the maximum', () => {
    expect(currentFullness(900, at, at)).toBe(100);
  });

  it('treats a missing timestamp as just now', () => {
    expect(currentFullness(55, null)).toBe(55);
  });
});

describe('moodFor', () => {
  it('is sad when hungry and happy when fed, and nothing worse', () => {
    expect(moodFor(100)).toBe('happy');
    expect(moodFor(60)).toBe('happy');
    expect(moodFor(59)).toBe('ok');
    expect(moodFor(25)).toBe('ok');
    expect(moodFor(24)).toBe('hungry');
    expect(moodFor(0)).toBe('hungry');
  });
});

describe('catalogue', () => {
  it('has unique ids, because they are saved in the database', () => {
    const ids = [...CLOTHES.map((c) => c.id), ...FOODS.map((f) => f.id), ...PETS.map((p) => p.kind)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('prices everything above zero and uses only known slots, kinds and presets', () => {
    for (const item of [...CLOTHES, ...FOODS, ...PETS]) expect(item.price).toBeGreaterThan(0);
    for (const c of CLOTHES) expect(OUTFIT_SLOTS).toContain(c.slot);
    for (const p of PETS) expect(PET_KINDS).toContain(p.kind);
    expect(CHARACTER_PRESETS).toHaveLength(4);
  });

  it('feeds people and pets with different things, and every food fills something', () => {
    expect(FOODS.some((f) => f.for === 'character')).toBe(true);
    expect(FOODS.some((f) => f.for === 'pet')).toBe(true);
    for (const f of FOODS) expect(f.fullness).toBeGreaterThan(0);
  });
});
