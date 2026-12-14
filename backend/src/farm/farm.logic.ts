/** The rules of the study farm, free of the database so they can be tested on their own. */
import type { Planting, Plot } from './farm.entity.js';

export interface Crop {
  id: string;
  name: string;
  /** Stars for one seed. */
  seedPrice: number;
  /** Stars for one harvested crop. */
  sellPrice: number;
  /** Minutes of focused study from seed to harvest. */
  growMinutes: number;
  /** Fullness the character gets from eating one. */
  fullness: number;
}

// ids are stored in the database: never reuse or rename one once it has shipped
export const CROPS: Crop[] = [
  { id: 'carrot', name: 'Cà rốt', seedPrice: 1, sellPrice: 2, growMinutes: 10, fullness: 15 },
  { id: 'strawberry', name: 'Dâu tây', seedPrice: 2, sellPrice: 4, growMinutes: 25, fullness: 25 },
  { id: 'sunflower', name: 'Hướng dương', seedPrice: 3, sellPrice: 6, growMinutes: 45, fullness: 35 },
];

export const PLOT_COUNT = 6;
export const OPEN_PLOTS = 4;
/** Stars to open each locked plot, by plot number. */
export const UNLOCK_PRICES: Record<number, number> = { 4: 5, 5: 10 };

export const cropById = (id: unknown): Crop | undefined => CROPS.find((c) => c.id === id);
export const seedItemId = (cropId: string) => `seed_${cropId}`;
export const produceItemId = (cropId: string) => `crop_${cropId}`;

/** The stored plots, always six of them and the first four open. */
export function normalizePlots(stored: Plot[] | null | undefined): Plot[] {
  return Array.from({ length: PLOT_COUNT }, (_, i) => ({
    unlocked: i < OPEN_PLOTS || stored?.[i]?.unlocked === true,
    planting: stored?.[i]?.planting ?? null,
  }));
}

export type Stage = 'sprout' | 'growing' | 'ripe';

/**
 * How far a crop is. Study minutes never count for more than the time that has really passed since planting, so a
 * sitting that was already running, or one reported twice, cannot ripen a crop early.
 */
export function growthOf(planting: Planting, studiedMinutes: number, now: Date = new Date()) {
  const crop = cropById(planting.cropId);
  const need = crop?.growMinutes ?? 0;
  const passed = Math.max(0, Math.floor((now.getTime() - new Date(planting.plantedAt).getTime()) / 60_000));
  const done = Math.min(need, Math.min(Math.max(0, studiedMinutes), passed) + planting.bonusMinutes);
  const progress = need ? done / need : 1;
  const stage: Stage = progress >= 1 ? 'ripe' : progress >= 0.5 ? 'growing' : 'sprout';
  return { progress, stage, minutesLeft: Math.max(0, need - done) };
}
