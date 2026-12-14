import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';
import type { CompanionState } from './companionApi.ts';

export interface Crop { id: string; name: string; seedPrice: number; sellPrice: number; growMinutes: number; fullness: number }
export type CropStage = 'sprout' | 'growing' | 'ripe';
export interface PlotView {
  slot: number;
  unlocked: boolean;
  /** Stars to open it; null once open. */
  unlockPrice: number | null;
  crop: { cropId: string; stage: CropStage; progress: number; minutesLeft: number } | null;
}
export interface FarmView { plots: PlotView[]; crops: Crop[]; testMode: boolean }
/** Every farm call answers with both, since most of them change stars or the bag too. */
export interface FarmState { farm: FarmView; companion: CompanionState }

export const seedItemId = (cropId: string) => `seed_${cropId}`;
export const produceItemId = (cropId: string) => `crop_${cropId}`;

async function send(path: string, body?: unknown): Promise<FarmState> {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE}/api/farm${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = 'Chưa kết nối được, bạn thử lại sau nhé.';
    try {
      const data = (await res.json()) as { message?: string | string[] };
      const m = Array.isArray(data.message) ? data.message[0] : data.message;
      if (res.status !== 401 && typeof m === 'string' && m) message = m;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  return res.json() as Promise<FarmState>;
}

export const farmApi = {
  get: () => send(''),
  buySeed: (cropId: string, qty = 1) => send('/seeds', { cropId, qty }),
  unlock: (slot: number) => send('/unlock', { slot }),
  plant: (slot: number, cropId: string) => send('/plant', { slot, cropId }),
  harvest: (slot: number) => send('/harvest', { slot }),
  sell: (cropId: string, qty = 1) => send('/sell', { cropId, qty }),
  eat: (cropId: string) => send('/eat', { cropId }),
  testGrow: (slot: number) => send('/test-grow', { slot }),
};
