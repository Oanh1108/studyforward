import { describe, expect, it } from 'vitest';
import { growthOf, normalizePlots } from './farm.logic.js';

const at = (minutesAgo: number, now: Date) => ({ cropId: 'carrot', plantedAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(), afterSessionId: 0, bonusMinutes: 0 });

describe('farm rules', () => {
  const now = new Date('2026-12-14T10:00:00Z');

  it('goes through sprout, growing and ripe as study minutes add up', () => {
    expect(growthOf(at(60, now), 0, now).stage).toBe('sprout');
    expect(growthOf(at(60, now), 5, now).stage).toBe('growing');
    expect(growthOf(at(60, now), 10, now)).toMatchObject({ stage: 'ripe', minutesLeft: 0 });
  });

  it('never counts more minutes than have passed since planting', () => {
    expect(growthOf(at(2, now), 600, now)).toMatchObject({ stage: 'sprout', minutesLeft: 8 });
  });

  it('adds the minutes of the test mode on top', () => {
    expect(growthOf({ ...at(0, now), bonusMinutes: 10 }, 0, now).stage).toBe('ripe');
  });

  it('always has six plots with the first four open', () => {
    const plots = normalizePlots([]);
    expect(plots.map((p) => p.unlocked)).toEqual([true, true, true, true, false, false]);
    expect(normalizePlots([...plots.slice(0, 4), { unlocked: true, planting: null }])[4].unlocked).toBe(true);
  });
});
