'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Gift,
  PawPrint,
  Pencil,
  RefreshCw,
  Shirt,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { useCompanion } from '@/lib/companion/useCompanion';
import type {
  ClothingItem,
  FoodItem,
  Mood,
  OutfitSlot,
  PetItem,
} from '@/lib/companionApi';
import { CharacterFigure, ClothingIcon, ItemIcon, PetFigure, type Reaction } from './CompanionArt';

type PanelTab = 'wardrobe' | 'shop' | 'pantry';

const MAX_NAME_LENGTH = 30;
const TOAST_DURATION_MS = 2500;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-card)]';

const PRESET_LABELS: Record<string, string> = {
  boy1: 'Bạn nam 1',
  boy2: 'Bạn nam 2',
  girl1: 'Bạn nữ 1',
  girl2: 'Bạn nữ 2',
};

const SLOT_META: ReadonlyArray<{ slot: OutfitSlot; label: string }> = [
  { slot: 'hat', label: 'Mũ' },
  { slot: 'top', label: 'Áo' },
  { slot: 'accessory', label: 'Phụ kiện' },
];

const TAB_META: ReadonlyArray<{ id: PanelTab; label: string }> = [
  { id: 'wardrobe', label: 'Tủ đồ' },
  { id: 'shop', label: 'Cửa hàng' },
  { id: 'pantry', label: 'Túi đồ ăn' },
];

const MOOD_STYLES: Record<
  Mood,
  { label: string; barClass: string; badgeClass: string }
> = {
  happy: {
    label: 'Vui',
    barClass: 'bg-emerald-500',
    badgeClass:
      'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  ok: {
    label: 'Bình thường',
    barClass: 'bg-amber-500',
    badgeClass:
      'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  hungry: {
    label: 'Đói',
    barClass: 'bg-rose-500',
    badgeClass:
      'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
};

function presetLabel(preset: string, index: number): string {
  return PRESET_LABELS[preset] ?? `Nhân vật ${index + 1}`;
}

function clampFullness(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function slotLabel(slot: OutfitSlot): string {
  const found = SLOT_META.find((item) => item.slot === slot);
  return found ? found.label : slot;
}

/** Thanh thông báo lỗi đỏ nhạt có nút đóng. */
function ErrorBanner({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-light)] px-4 py-2.5 text-sm text-rose-700 dark:text-rose-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="font-medium leading-snug">{message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng thông báo lỗi"
        className={`inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-200 ${FOCUS_RING}`}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Thanh hiển thị độ no 0-100 và nhãn trạng thái theo tâm trạng. */
function FullnessMeter({
  fullness,
  mood,
  label,
}: {
  fullness: number;
  mood: Mood;
  label: string;
}) {
  const value = clampFullness(fullness);
  const style = MOOD_STYLES[mood];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-bold ${style.badgeClass}`}
        >
          {style.label}
        </span>
        <span className="font-bold tabular-nums text-[var(--text-secondary)]">
          Độ no {value}/100
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${style.barClass}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

/** Khối tên có nút sửa tên nhỏ dạng nội tuyến. */
function EditableName({
  fieldId,
  name,
  targetLabel,
  busy,
  onSave,
}: {
  fieldId: string;
  name: string;
  targetLabel: string;
  busy: boolean;
  onSave: (nextName: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || busy) return;
    if (trimmed === name) {
      setEditing(false);
      return;
    }
    const ok = await onSave(trimmed);
    if (ok) {
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
        <label className="sr-only" htmlFor={`rename-${fieldId}`}>
          Đổi tên {targetLabel}
        </label>
        <input
          ref={inputRef}
          id={`rename-${fieldId}`}
          type="text"
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setDraft(name);
              setEditing(false);
            }
          }}
          disabled={busy}
          placeholder={`Nhập tên ${targetLabel}...`}
          className={`w-full min-h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${FOCUS_RING}`}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
            {draft.length}/{MAX_NAME_LENGTH}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(name);
                setEditing(false);
              }}
              disabled={busy}
              className={`inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy || draft.trim().length === 0}
              className={`inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl bg-[var(--brand)] px-3.5 text-xs font-bold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
            >
              Lưu
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="truncate text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
        {name}
      </h2>
      <button
        type="button"
        onClick={() => {
          setDraft(name);
          setEditing(true);
        }}
        disabled={busy}
        aria-label={`Đổi tên ${targetLabel}`}
        className={`inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Khung chờ tải gọn nhẹ. */
function LoadingSkeleton() {
  return (
    <div
      className="w-full space-y-5 pb-10"
      aria-busy="true"
      aria-label="Đang tải giao diện bạn đồng hành"
    >
      <div className="animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-6 w-48 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="h-4 w-72 max-w-full rounded-lg bg-[var(--bg-subtle)]" />
          </div>
          <div className="h-12 w-32 rounded-2xl bg-[var(--bg-subtle)]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="animate-pulse space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5">
            <div className="mx-auto h-56 w-44 rounded-2xl bg-[var(--bg-subtle)]" />
            <div className="h-5 w-36 rounded-lg bg-[var(--bg-subtle)]" />
            <div className="h-3 w-full rounded-full bg-[var(--bg-subtle)]" />
          </div>
          <div className="animate-pulse h-28 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5" />
        </div>
        <div className="animate-pulse space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 lg:col-span-7">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-11 rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-11 rounded-xl bg-[var(--bg-subtle)]" />
            <div className="h-11 rounded-xl bg-[var(--bg-subtle)]" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
            <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
            <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Màn hình tạo nhân vật lần đầu. */
function CreateCharacterScreen({
  presets,
  busy,
  error,
  onClearError,
  onCreate,
}: {
  presets: string[];
  busy: boolean;
  error: string | null;
  onClearError: () => void;
  onCreate: (preset: string, name: string) => Promise<boolean>;
}) {
  const [selectedPreset, setSelectedPreset] = useState<string>(
    presets[0] ?? 'boy1',
  );
  const [name, setName] = useState('');

  const activePreset = presets.includes(selectedPreset)
    ? selectedPreset
    : (presets[0] ?? 'boy1');

  const trimmedName = name.trim();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!trimmedName || !activePreset || busy) return;
    await onCreate(activePreset, trimmedName);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-10 animate-fade-up">
      <header className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 py-1 text-xs font-bold text-[var(--brand-text)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Bạn đồng hành học tập
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
              Chào mừng bạn tạo nhân vật đồng hành
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Chọn diện mạo yêu thích và đặt tên để cùng nhau tích sao qua mỗi phiên học.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-primary)]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Gift className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="flex-1 text-xs font-semibold leading-relaxed sm:text-sm">
            Quà làm quen: tặng ngay{' '}
            <strong className="font-extrabold">5 sao</strong> và{' '}
            <strong className="font-extrabold">2 quả táo</strong> khi bạn bắt đầu!
          </p>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold tabular-nums">
              <ItemIcon id="star" name="Sao" className="h-4 w-4" />5
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-bold tabular-nums">
              <ItemIcon id="food_apple" name="Quả táo" className="h-4 w-4" />2
            </span>
          </div>
        </div>
      </header>

      {error && <ErrorBanner message={error} onClose={onClearError} />}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6"
      >
        <fieldset className="space-y-3">
          <legend className="text-sm font-extrabold text-[var(--text-primary)]">
            Chọn nhân vật của bạn
          </legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {presets.map((preset, index) => {
              const isSelected = activePreset === preset;
              const label = presetLabel(preset, index);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSelectedPreset(preset)}
                  disabled={busy}
                  aria-pressed={isSelected}
                  className={`relative flex min-h-10 cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3.5 text-center transition-all disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING} ${
                    isSelected
                      ? 'border-[var(--brand)] bg-[var(--brand-light)] ring-1 ring-[var(--brand)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--brand)]/50'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                  <div className="w-24 sm:w-28">
                    <CharacterFigure
                      preset={preset}
                      outfit={{}}
                      mood="happy"
                      name={label}
                      className="w-full"
                    />
                  </div>
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="companion-create-name"
                className="text-sm font-extrabold text-[var(--text-primary)]"
              >
                Tên nhân vật
              </label>
              <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                {name.length}/{MAX_NAME_LENGTH}
              </span>
            </div>
            <input
              id="companion-create-name"
              type="text"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
              placeholder="Ví dụ: Mochi, Bông, Minh..."
              className={`w-full min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${FOCUS_RING}`}
            />
          </div>

          <button
            type="submit"
            disabled={busy || trimmedName.length === 0}
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-6 text-sm font-extrabold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
          >
            <span>{busy ? 'Đang tạo...' : 'Bắt đầu'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}

/** Giao diện trò chơi nuôi nhân vật và thú cưng cho học viên. */
export function CompanionPanel() {
  const {
    state,
    loading,
    error,
    busy,
    reload,
    clearError,
    create,
    rename,
    buy,
    adoptPet,
    equip,
    feed,
  } = useCompanion();

  const [activeTab, setActiveTab] = useState<PanelTab>('wardrobe');
  const [toast, setToast] = useState<string | null>(null);
  const [adoptingKind, setAdoptingKind] = useState<string | null>(null);
  const [petNameDraft, setPetNameDraft] = useState('');
  const [charReaction, setCharReaction] = useState<Reaction>(null);
  const [petReaction, setPetReaction] = useState<Reaction>(null);
  const react = useCallback((who: 'character' | 'pet', kind: 'eat' | 'cheer') => {
    const set = who === 'character' ? setCharReaction : setPetReaction;
    set((prev) => ({ kind, n: (prev?.n ?? 0) + 1 }));
  }, []);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const petShopSectionRef = useRef<HTMLElement | null>(null);
  const petAdoptInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (adoptingKind) {
      petAdoptInputRef.current?.focus();
    }
  }, [adoptingKind]);

  const openShop = useCallback((focusPets = false) => {
    setActiveTab('shop');
    if (focusPets) {
      requestAnimationFrame(() => {
        petShopSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
    }
  }, []);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % TAB_META.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TAB_META.length) % TAB_META.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = TAB_META.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(TAB_META[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  if (loading && !state) {
    return <LoadingSkeleton />;
  }

  if (!state) {
    return (
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-light)] text-rose-600 dark:text-rose-300">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-extrabold text-[var(--text-primary)]">
            Không tải được Bạn đồng hành
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {error ?? 'Chưa kết nối được máy chủ, bạn vui lòng thử lại.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[var(--brand)] px-5 text-sm font-bold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] ${FOCUS_RING}`}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  if (state.character === null) {
    return (
      <CreateCharacterScreen
        presets={state.catalog.presets}
        busy={busy}
        error={error}
        onClearError={clearError}
        onCreate={create}
      />
    );
  }

  const character = state.character;
  const pet = state.pet;
  const rules = state.rules;

  const ownedClothes: ClothingItem[] = state.catalog.clothes.filter(
    (item) => (state.inventory[item.id] ?? 0) > 0,
  );
  const characterFoods: FoodItem[] = state.catalog.foods.filter(
    (item) => item.for === 'character',
  );
  const petFoods: FoodItem[] = state.catalog.foods.filter(
    (item) => item.for === 'pet',
  );
  const ownedFoods: Array<{ food: FoodItem; qty: number }> = state.catalog.foods
    .map((food) => ({ food, qty: state.inventory[food.id] ?? 0 }))
    .filter((entry) => entry.qty > 0);

  const handleRenameCharacter = async (nextName: string): Promise<boolean> => {
    const ok = await rename('character', nextName);
    if (ok) showToast(`Đã đổi tên nhân vật thành ${nextName}`);
    return ok;
  };

  const handleRenamePet = async (nextName: string): Promise<boolean> => {
    const ok = await rename('pet', nextName);
    if (ok) showToast(`Đã đổi tên thú cưng thành ${nextName}`);
    return ok;
  };

  const handleEquip = async (slot: OutfitSlot, item: ClothingItem) => {
    const isEquipped = character.outfit[slot] === item.id;
    const ok = await equip(slot, isEquipped ? null : item.id);
    if (ok) {
      showToast(isEquipped ? `Đã tháo ${item.name}` : `Đã mặc ${item.name}`);
      if (!isEquipped) react('character', 'cheer');
    }
  };

  const handleBuyClothing = async (item: ClothingItem) => {
    const ok = await buy(item.id, 1);
    if (ok) showToast(`Đã mua ${item.name}`);
  };

  const handleBuyFood = async (food: FoodItem, qty: number) => {
    const ok = await buy(food.id, qty);
    if (ok) {
      showToast(qty > 1 ? `Đã mua ${qty} ${food.name}` : `Đã mua ${food.name}`);
    }
  };

  const handleAdoptSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
    petItem: PetItem,
  ) => {
    e.preventDefault();
    const trimmed = petNameDraft.trim();
    if (!trimmed || busy) return;
    const ok = await adoptPet(petItem.kind, trimmed);
    if (ok) {
      setAdoptingKind(null);
      setPetNameDraft('');
      showToast(`Đã nhận nuôi ${trimmed}`);
      react('pet', 'cheer');
    }
  };

  const handleFeed = async (food: FoodItem) => {
    const target: 'character' | 'pet' = food.for;
    const ok = await feed(target, food.id);
    if (ok) {
      react(target, 'eat');
      showToast(
        target === 'character' ? 'Nhân vật đã no hơn' : 'Thú cưng đã no hơn',
      );
    }
  };

  const renderTabIcon = (tabId: PanelTab) => {
    if (tabId === 'wardrobe') {
      return <Shirt className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
    if (tabId === 'shop') {
      return <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
    return <Utensils className="h-4 w-4 shrink-0" aria-hidden="true" />;
  };

  return (
    <div className="w-full space-y-5 pb-10 animate-fade-up">
      {/* Thanh tiêu đề và số sao */}
      <header className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-black tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Bạn đồng hành học tập
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Học mỗi <strong className="font-bold text-[var(--text-primary)]">{rules.minutesPerStar} phút</strong>{' '}
            được <strong className="font-bold text-[var(--text-primary)]">1 sao</strong>, chuỗi từ{' '}
            <strong className="font-bold text-[var(--text-primary)]">{rules.streakBonusFrom} ngày</strong> liên tiếp
            thưởng thêm <strong className="font-bold text-[var(--text-primary)]">{rules.streakBonusStars} sao</strong>{' '}
            mỗi ngày học đầu tiên.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 sm:self-auto">
          <ItemIcon id="star" name="Sao" className="h-7 w-7 shrink-0" />
          <div>
            <div className="text-xl font-black leading-none tabular-nums text-[var(--text-primary)]">
              {state.stars}
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-[var(--text-muted)]">
              sao hiện có
            </div>
          </div>
        </div>
      </header>

      {/* Vùng thông báo trạng thái ngắn gọn cho người dùng và trình đọc màn hình */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={toast ? 'block' : 'sr-only'}
      >
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* Thanh cảnh báo lỗi */}
      {error && <ErrorBanner message={error} onClose={clearError} />}

      {/* Bố cục chính 2 cột trên màn hình rộng, 1 cột trên điện thoại */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Cột trái: thẻ nhân vật lớn và thẻ thú cưng */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:content-start">
          {/* Thẻ nhân vật */}
          <section
            aria-label="Thông tin nhân vật"
            className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5"
          >
            <div className="flex items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-5">
              <CharacterFigure
                preset={character.preset}
                outfit={character.outfit}
                mood={character.mood}
                name={character.name}
                animated
                reaction={charReaction}
                className="w-40 sm:w-44 lg:w-48"
              />
            </div>

            <div className="space-y-3">
              <EditableName
                fieldId="character"
                name={character.name}
                targetLabel="nhân vật"
                busy={busy}
                onSave={handleRenameCharacter}
              />
              <FullnessMeter
                fullness={character.fullness}
                mood={character.mood}
                label="Độ no của nhân vật"
              />
            </div>
          </section>

          {/* Thẻ thú cưng hoặc lời mời nhận nuôi */}
          <section
            aria-label="Thông tin thú cưng"
            className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5"
          >
            {pet ? (
              <>
                <div className="flex items-center gap-4">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2">
                    <PetFigure
                      kind={pet.kind}
                      mood={pet.mood}
                      name={pet.name}
                      animated
                      reaction={petReaction}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      <PawPrint className="h-3.5 w-3.5" aria-hidden="true" />
                      Thú cưng
                    </span>
                    <EditableName
                      fieldId="pet"
                      name={pet.name}
                      targetLabel="thú cưng"
                      busy={busy}
                      onSave={handleRenamePet}
                    />
                  </div>
                </div>
                <FullnessMeter
                  fullness={pet.fullness}
                  mood={pet.mood}
                  label="Độ no của thú cưng"
                />
              </>
            ) : (
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                    <PawPrint className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                      Nhận nuôi thú cưng
                    </h2>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Bạn chưa có thú cưng nào. Ghé Cửa hàng để đón một người bạn nhỏ về đồng hành nhé.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openShop(true)}
                  className={`inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--brand)]/40 bg-[var(--brand-light)] px-4 text-xs font-extrabold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--on-brand)] ${FOCUS_RING}`}
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Mở Cửa hàng
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Cột phải: 3 tab Tủ đồ / Cửa hàng / Túi đồ ăn */}
        <section className="flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 lg:col-span-7">
          <div
            role="tablist"
            aria-label="Các mục quản lý bạn đồng hành"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5"
          >
            {TAB_META.map((tab, index) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`companion-tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls={`companion-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-extrabold sm:gap-1.5 sm:px-3 transition-colors sm:text-sm ${FOCUS_RING} ${
                    isSelected
                      ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {renderTabIcon(tab.id)}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Nội dung tab Tủ đồ */}
          {activeTab === 'wardrobe' && (
            <div
              role="tabpanel"
              id="companion-panel-wardrobe"
              aria-labelledby="companion-tab-wardrobe"
              className="mt-5 space-y-5"
            >
              {ownedClothes.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--text-muted)]">
                    <Shirt className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                      Tủ đồ đang trống
                    </h3>
                    <p className="max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                      Bạn chưa sở hữu trang phục nào. Hãy tích sao và ghé Cửa hàng để sắm mũ, áo và phụ kiện cho nhân vật nhé.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openShop(false)}
                    className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-xs font-bold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] ${FOCUS_RING}`}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Qua Cửa hàng
                  </button>
                </div>
              ) : (
                SLOT_META.map(({ slot, label }) => {
                  const items = ownedClothes.filter(
                    (item) => item.slot === slot,
                  );
                  return (
                    <div key={slot} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                          {label}
                        </h3>
                        <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                          {items.length} món
                        </span>
                      </div>

                      {items.length === 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                          <span>Chưa có món nào trong mục {label.toLowerCase()}.</span>
                          <button
                            type="button"
                            onClick={() => openShop(false)}
                            className={`inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl px-3 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${FOCUS_RING}`}
                          >
                            Xem ở Cửa hàng
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {items.map((item) => {
                            const isEquipped =
                              character.outfit[slot] === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                disabled={busy}
                                aria-pressed={isEquipped}
                                onClick={() => void handleEquip(slot, item)}
                                className={`relative flex min-h-10 cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3.5 text-center transition-all disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING} ${
                                  isEquipped
                                    ? 'border-[var(--brand)] bg-[var(--brand-light)] ring-1 ring-[var(--brand)]'
                                    : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--brand)]/60'
                                }`}
                              >
                                {isEquipped && (
                                  <span
                                    className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]"
                                    aria-hidden="true"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </span>
                                )}
                                <ClothingIcon
                                  id={item.id}
                                  name={item.name}
                                  className="h-16 w-16"
                                />
                                <div className="space-y-0.5">
                                  <div className="text-xs font-extrabold text-[var(--text-primary)]">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                                    {isEquipped ? 'Đang mặc · Bấm để tháo' : 'Bấm để mặc'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Nội dung tab Cửa hàng */}
          {activeTab === 'shop' && (
            <div
              role="tabpanel"
              id="companion-panel-shop"
              aria-labelledby="companion-tab-shop"
              className="mt-5 space-y-6"
            >
              {/* Mục Quần áo */}
              <section aria-labelledby="shop-clothes-heading" className="space-y-3">
                <h3
                  id="shop-clothes-heading"
                  className="text-sm font-extrabold text-[var(--text-primary)]"
                >
                  Quần áo
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {state.catalog.clothes.map((item) => {
                    const owned = (state.inventory[item.id] ?? 0) > 0;
                    const missing = item.price - state.stars;
                    const canAfford = missing <= 0;

                    return (
                      <article
                        key={item.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5"
                      >
                        <div className="flex flex-col items-center gap-2 text-center">
                          <div className="flex h-20 w-full items-center justify-center rounded-xl bg-[var(--bg-card)] p-2">
                            <ClothingIcon
                              id={item.id}
                              name={item.name}
                              className="h-16 w-16"
                            />
                          </div>
                          <div>
                            <div className="text-xs font-extrabold text-[var(--text-primary)]">
                              {item.name}
                            </div>
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                              {slotLabel(item.slot)}
                            </div>
                          </div>
                          <div className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                            <ItemIcon id="star" name="Sao" className="h-4 w-4" />
                            <span>{item.price} sao</span>
                          </div>
                        </div>

                        {owned ? (
                          <button
                            type="button"
                            disabled
                            className="inline-flex min-h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Đã có
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !canAfford}
                            onClick={() => void handleBuyClothing(item)}
                            className={`inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-extrabold transition-colors disabled:cursor-not-allowed ${FOCUS_RING} ${
                              canAfford
                                ? 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50'
                                : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-75'
                            }`}
                          >
                            {canAfford ? 'Mua ngay' : `Thiếu ${missing} sao`}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Mục Thức ăn */}
              <section aria-labelledby="shop-foods-heading" className="space-y-4">
                <h3
                  id="shop-foods-heading"
                  className="text-sm font-extrabold text-[var(--text-primary)]"
                >
                  Thức ăn
                </h3>

                {(
                  [
                    { title: 'Cho nhân vật', items: characterFoods },
                    { title: 'Cho thú cưng', items: petFoods },
                  ] as ReadonlyArray<{ title: string; items: FoodItem[] }>
                ).map((group) => (
                  <div key={group.title} className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {group.title}
                    </h4>
                    <div className="space-y-2.5">
                      {group.items.map((food) => {
                        const ownedQty = state.inventory[food.id] ?? 0;
                        const missingOne = food.price - state.stars;
                        const canBuyOne = missingOne <= 0;
                        const priceFive = food.price * 5;
                        const missingFive = priceFive - state.stars;
                        const canBuyFive = missingFive <= 0;

                        return (
                          <article
                            key={food.id}
                            className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] p-1.5">
                                <ItemIcon
                                  id={food.id}
                                  name={food.name}
                                  className="h-9 w-9"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-extrabold text-[var(--text-primary)]">
                                    {food.name}
                                  </span>
                                  {ownedQty > 0 && (
                                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                                      Đang có {ownedQty}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                    +{food.fullness} độ no
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-bold tabular-nums text-[var(--text-primary)]">
                                    <ItemIcon
                                      id="star"
                                      name="Sao"
                                      className="h-3.5 w-3.5"
                                    />
                                    {food.price} sao
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                              <button
                                type="button"
                                disabled={busy || !canBuyOne}
                                onClick={() => void handleBuyFood(food, 1)}
                                className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl px-3.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed sm:flex-initial ${FOCUS_RING} ${
                                  canBuyOne
                                    ? 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50'
                                    : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-75'
                                }`}
                              >
                                {canBuyOne
                                  ? 'Mua 1'
                                  : `Thiếu ${missingOne} sao`}
                              </button>

                              <button
                                type="button"
                                disabled={busy || !canBuyFive}
                                onClick={() => void handleBuyFood(food, 5)}
                                className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl px-3.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed sm:flex-initial ${FOCUS_RING} ${
                                  canBuyFive
                                    ? 'border border-[var(--brand)]/50 bg-[var(--brand-light)] text-[var(--brand-text)] hover:bg-[var(--brand)] hover:text-[var(--on-brand)] disabled:opacity-50'
                                    : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-75'
                                }`}
                              >
                                {canBuyFive
                                  ? `Mua 5 (${priceFive} sao)`
                                  : `Thiếu ${missingFive} sao`}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </section>

              {/* Mục Thú cưng */}
              <section
                ref={petShopSectionRef}
                aria-labelledby="shop-pets-heading"
                className="space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3
                    id="shop-pets-heading"
                    className="text-sm font-extrabold text-[var(--text-primary)]"
                  >
                    Thú cưng
                  </h3>
                  <span className="text-xs text-[var(--text-muted)]">
                    Mỗi học viên nhận nuôi tối đa 1 thú cưng
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {state.catalog.pets.map((petItem) => {
                    const hasPet = pet !== null;
                    const missing = petItem.price - state.stars;
                    const canAfford = missing <= 0;
                    const isAdopting = !hasPet && adoptingKind === petItem.kind;

                    return (
                      <article
                        key={petItem.kind}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-card)] p-2">
                            <PetFigure
                              kind={petItem.kind}
                              mood="happy"
                              name={petItem.name}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <h4 className="text-sm font-extrabold text-[var(--text-primary)]">
                              {petItem.name}
                            </h4>
                            <div className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                              <ItemIcon
                                id="star"
                                name="Sao"
                                className="h-4 w-4"
                              />
                              <span>{petItem.price} sao</span>
                            </div>
                          </div>
                        </div>

                        {hasPet ? (
                          <button
                            type="button"
                            disabled
                            className="inline-flex min-h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {pet?.kind === petItem.kind ? 'Đã nhận nuôi' : 'Đã có thú cưng'}
                          </button>
                        ) : isAdopting ? (
                          <form
                            onSubmit={(e) => void handleAdoptSubmit(e, petItem)}
                            className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={`adopt-pet-name-${petItem.kind}`}
                                className="text-xs font-bold text-[var(--text-primary)]"
                              >
                                Đặt tên cho thú cưng
                              </label>
                              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                                {petNameDraft.length}/{MAX_NAME_LENGTH}
                              </span>
                            </div>
                            <input
                              ref={petAdoptInputRef}
                              id={`adopt-pet-name-${petItem.kind}`}
                              type="text"
                              value={petNameDraft}
                              maxLength={MAX_NAME_LENGTH}
                              onChange={(e) => setPetNameDraft(e.target.value)}
                              disabled={busy}
                              placeholder={`Ví dụ: ${petItem.name} nhỏ...`}
                              className={`w-full min-h-10 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${FOCUS_RING}`}
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setAdoptingKind(null);
                                  setPetNameDraft('');
                                }}
                                className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
                              >
                                Hủy
                              </button>
                              <button
                                type="submit"
                                disabled={busy || petNameDraft.trim().length === 0}
                                className={`inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[var(--brand)] px-3 text-xs font-extrabold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
                              >
                                Xác nhận
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !canAfford}
                            onClick={() => {
                              setAdoptingKind(petItem.kind);
                              setPetNameDraft('');
                            }}
                            className={`inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-extrabold transition-colors disabled:cursor-not-allowed ${FOCUS_RING} ${
                              canAfford
                                ? 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50'
                                : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-75'
                            }`}
                          >
                            {canAfford ? 'Nhận nuôi' : `Thiếu ${missing} sao`}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* Nội dung tab Túi đồ ăn */}
          {activeTab === 'pantry' && (
            <div
              role="tabpanel"
              id="companion-panel-pantry"
              aria-labelledby="companion-tab-pantry"
              className="mt-5 space-y-3"
            >
              {ownedFoods.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-card)] text-[var(--text-muted)]">
                    <Utensils className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                      Túi đồ ăn đang trống
                    </h3>
                    <p className="max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                      Hiện bạn chưa có món ăn nào. Ghé Cửa hàng để mua thêm thức ăn cho nhân vật hoặc thú cưng nhé.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openShop(false)}
                    className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-xs font-bold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] ${FOCUS_RING}`}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Mua ở Cửa hàng
                  </button>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {ownedFoods.map(({ food, qty }) => {
                    const isForPet = food.for === 'pet';
                    const petMissing = isForPet && pet === null;
                    const buttonLabel = isForPet
                      ? 'Cho thú cưng ăn'
                      : 'Cho nhân vật ăn';

                    return (
                      <li
                        key={food.id}
                        className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] p-1.5">
                            <ItemIcon
                              id={food.id}
                              name={food.name}
                              className="h-9 w-9"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-extrabold text-[var(--text-primary)]">
                                {food.name}
                              </span>
                              <span className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                                x{qty}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                              <span>
                                {isForPet ? 'Cho thú cưng' : 'Cho nhân vật'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                +{food.fullness} độ no
                              </span>
                            </div>
                            {petMissing && (
                              <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                Bạn cần nhận nuôi thú cưng trước khi dùng món này.
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy || petMissing}
                          onClick={() => void handleFeed(food)}
                          className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition-colors disabled:cursor-not-allowed ${FOCUS_RING} ${
                            petMissing
                              ? 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-70'
                              : 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50'
                          }`}
                        >
                          <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                          {buttonLabel}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
