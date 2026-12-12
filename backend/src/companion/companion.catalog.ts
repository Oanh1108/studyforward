/**
 * What the learner can get for their stars. The catalogue lives in code (no admin screen yet): ids are stored in the
 * database, so never reuse or rename an id once it has shipped; add a new one instead.
 */

export const CHARACTER_PRESETS = ['boy1', 'boy2', 'girl1', 'girl2'] as const;
export type CharacterPreset = (typeof CHARACTER_PRESETS)[number];

export const OUTFIT_SLOTS = ['hat', 'top', 'accessory'] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

export interface ClothingItem {
  id: string;
  slot: OutfitSlot;
  name: string;
  price: number;
}

export interface FoodItem {
  id: string;
  /** Who it feeds: people and pets eat different things. */
  for: 'character' | 'pet';
  name: string;
  price: number;
  /** Fullness points it restores (the meter goes from 0 to 100). */
  fullness: number;
}

export const PET_KINDS = ['cat', 'dog', 'rabbit', 'penguin'] as const;
export type PetKind = (typeof PET_KINDS)[number];

export interface PetItem {
  kind: PetKind;
  name: string;
  price: number;
}

export const CLOTHES: ClothingItem[] = [
  { id: 'hat_beanie', slot: 'hat', name: 'Mũ len', price: 6 },
  { id: 'hat_santa', slot: 'hat', name: 'Mũ ông già Noel', price: 10 },
  { id: 'hat_crown', slot: 'hat', name: 'Vương miện', price: 25 },
  { id: 'top_hoodie', slot: 'top', name: 'Áo hoodie', price: 12 },
  { id: 'top_xmas_sweater', slot: 'top', name: 'Áo len Giáng sinh', price: 15 },
  { id: 'top_suit', slot: 'top', name: 'Bộ vest', price: 20 },
  { id: 'acc_glasses', slot: 'accessory', name: 'Kính tròn', price: 6 },
  { id: 'acc_scarf', slot: 'accessory', name: 'Khăn len', price: 8 },
  { id: 'acc_headphones', slot: 'accessory', name: 'Tai nghe', price: 10 },
];

export const FOODS: FoodItem[] = [
  { id: 'food_apple', for: 'character', name: 'Quả táo', price: 1, fullness: 15 },
  { id: 'food_sandwich', for: 'character', name: 'Bánh mì kẹp', price: 3, fullness: 35 },
  { id: 'food_ramen', for: 'character', name: 'Tô mì nóng', price: 5, fullness: 60 },
  { id: 'pet_kibble', for: 'pet', name: 'Hạt dinh dưỡng', price: 2, fullness: 30 },
  { id: 'pet_fish', for: 'pet', name: 'Cá nhỏ', price: 4, fullness: 55 },
];

export const PETS: PetItem[] = [
  { kind: 'cat', name: 'Mèo', price: 20 },
  { kind: 'dog', name: 'Chó', price: 20 },
  { kind: 'rabbit', name: 'Thỏ', price: 25 },
  { kind: 'penguin', name: 'Chim cánh cụt', price: 30 },
];

/** A newly created character starts with these, so the first meal and the first outfit change need no studying. */
export const STARTER_STARS = 5;
export const STARTER_FOOD: Record<string, number> = { food_apple: 2 };

export const clothingById = (id: unknown): ClothingItem | undefined => CLOTHES.find((c) => c.id === id);
export const foodById = (id: unknown): FoodItem | undefined => FOODS.find((f) => f.id === id);
export const petByKind = (kind: unknown): PetItem | undefined => PETS.find((p) => p.kind === kind);
