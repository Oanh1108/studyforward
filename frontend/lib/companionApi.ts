import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

export type Mood = 'happy' | 'ok' | 'hungry';
export type OutfitSlot = 'hat' | 'top' | 'accessory';
export type Outfit = Partial<Record<OutfitSlot, string>>;

export interface ClothingItem { id: string; slot: OutfitSlot; name: string; price: number }
export interface FoodItem { id: string; for: 'character' | 'pet'; name: string; price: number; fullness: number }
export interface PetItem { kind: string; name: string; price: number }

export interface CompanionState {
  stars: number;
  starMinutes: number;
  character: { preset: string; name: string; fullness: number; mood: Mood; outfit: Outfit } | null;
  pet: { kind: string; name: string; fullness: number; mood: Mood } | null;
  /** itemId -> how many the learner owns (clothes are 1, food can be more). */
  inventory: Record<string, number>;
  catalog: { presets: string[]; clothes: ClothingItem[]; foods: FoodItem[]; pets: PetItem[] };
  rules: { minutesPerStar: number; streakBonusFrom: number; streakBonusStars: number };
}

async function send<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE}/api/companion${path}`, {
    method,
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
  return res.json() as Promise<T>;
}

export const companionApi = {
  get: () => send<CompanionState>(''),
  create: (preset: string, name: string) => send<CompanionState>('', 'POST', { preset, name }),
  rename: (target: 'character' | 'pet', name: string) => send<CompanionState>('', 'PATCH', { target, name }),
  buy: (itemId: string, qty?: number) => send<CompanionState>('/buy', 'POST', { itemId, qty }),
  adoptPet: (kind: string, name: string) => send<CompanionState>('/pet', 'POST', { kind, name }),
  equip: (slot: OutfitSlot, itemId: string | null) => send<CompanionState>('/equip', 'POST', { slot, itemId }),
  feed: (target: 'character' | 'pet', foodId: string) => send<CompanionState>('/feed', 'POST', { target, foodId }),
};
