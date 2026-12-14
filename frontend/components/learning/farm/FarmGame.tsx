"use client";

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronRight, RefreshCw, ShoppingBag, Sprout, Wheat, X } from 'lucide-react';
import { useCompanion } from '@/lib/companion/useCompanion';
import { useFarm } from '@/lib/farm/useFarm';
import { bedSvg, cropSvg, ownIds } from '@/lib/farm/art';
import type { Crop, PlotView } from '@/lib/farmApi';
import { currentOwner } from '@/lib/dictation/owner';
import { modeInfo } from '@/lib/focus/modes';
import { adoptOldFlight, formatClock, isPaused, loadRun, remainingMs, type Run } from '@/lib/focus/timer';
import { useSessionState, writeSession } from '@/lib/sessionState';
import { CharacterFigure, ItemIcon, PetFigure, type Reaction } from '../companion/CompanionArt';
import { SCENERY, Sky } from '../companion/Scenery';
import { FarmArt, farmFocus, farmPrimary } from './FarmArt';
import { FarmSummary, ProduceList, SeedBag, SeedShop } from './FarmTabs';
import { Garden, type PlotEffect } from './Garden';

const TABS = [
  { id: 'seeds', label: 'Hạt giống', Icon: Sprout },
  { id: 'produce', label: 'Nông sản', Icon: Wheat },
  { id: 'shop', label: 'Cửa hàng', Icon: ShoppingBag },
] as const;
type FarmTab = (typeof TABS)[number]['id'];
const sanitizeTab = (raw: unknown): FarmTab | undefined => TABS.find((t) => t.id === raw)?.id;

/** The four things a bed goes through, so the pictures in the garden can be read at a glance. */
const STAGES = [
  { label: 'Đất trống', art: ownIds(bedSvg('empty'), 'key0') },
  { label: 'Nảy mầm', art: ownIds(bedSvg('sprout'), 'key1') },
  { label: 'Đang lớn', art: ownIds(bedSvg('growing'), 'key2') },
  { label: 'Chín, thu hoạch', art: ownIds(bedSvg('ripe'), 'key3') },
];

const chip = 'inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-xs font-bold text-[var(--text-secondary)]';
const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';

/** The focus session under way (kept in this browser), ticking while it runs. */
function useRunningSession() {
  const [run, setRun] = useState<Run | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const read = () => {
      const owner = currentOwner(window.localStorage, window.sessionStorage);
      adoptOldFlight(window.localStorage, owner);
      setRun(loadRun(window.localStorage, owner));
      setTick(Date.now());
    };
    read();
    // a session started, paused or finished in another tab
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);
  useEffect(() => {
    if (!run || isPaused(run)) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [run]);
  return { run, left: run ? remainingMs(run, tick) : 0 };
}

/** The farm page: a heads-up bar, the garden as the stage, and the bag, produce and seed shop beside it. */
export function FarmGame() {
  const router = useRouter();
  const { state, loading, error, busy, reload, clearError, replace } = useCompanion();
  const [farmError, setFarmError] = useState<string | null>(null);
  const farm = useFarm(replace, setFarmError);
  const { run, left } = useRunningSession();
  const [tab, setTab] = useSessionState<FarmTab>('farm:tab', 'seeds', sanitizeTab);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pickedPlot, setPickedPlot] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reaction, setReaction] = useState<Reaction>(null);
  /** The character beams for a moment after a home-grown meal, however hungry it still is. */
  const [delighted, setDelighted] = useState(false);
  const [effect, setEffect] = useState<PlotEffect>(null);
  const [meal, setMeal] = useState<{ cropId: string; n: number } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (delightTimer.current) clearTimeout(delightTimer.current);
  }, []);

  /** Opens a part of the focus playground. */
  const toPlayground = (scene: string) => {
    writeSession('focus:scene', scene);
    router.push('/flights');
  };

  const over = !!run && left <= 0;
  const place = run ? modeInfo(run.mode).name.toLowerCase() : '';
  const hud = (
    <header className={`${card} flex flex-wrap items-center gap-2 px-3 py-2.5`}>
      <button
        type="button"
        onClick={() => toPlayground('hub')}
        aria-label="Sân chơi tập trung"
        title="Sân chơi tập trung"
        className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-text)] ${farmFocus}`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </button>
      <h1 className="flex items-center gap-1.5 px-1 text-base font-black tracking-tight text-[var(--text-primary)] sm:text-lg">
        <Sprout className="h-5 w-5 text-[var(--brand-text)]" aria-hidden /> Nông trại
      </h1>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {run && (
          <>
            <span className={chip} data-testid="farm-session">
              <span className={`h-2 w-2 rounded-full ${!over && isPaused(run) ? 'bg-amber-500' : 'bg-emerald-500'}`} aria-hidden />
              <span className="tabular-nums">{over ? `Đủ giờ ở ${place}` : `${isPaused(run) ? 'Tạm dừng' : 'Đang học'} ở ${place} · ${formatClock(left)}`}</span>
            </span>
            <button type="button" onClick={() => toPlayground(run.mode)} className={`${farmPrimary} !min-h-10 !rounded-full !px-4`}>
              {over ? 'Nhận kết quả' : 'Quay lại phiên học'} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </>
        )}
        <span data-testid="farm-stars" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3.5 text-sm font-black tabular-nums text-[var(--text-primary)]">
          <ItemIcon id="star" name="Sao" className="h-4 w-4 shrink-0" />
          <span key={state?.stars ?? 'none'} className="farm-bump">{state?.stars ?? '–'}</span> <span className="text-[11px] font-bold text-[var(--text-muted)]">sao</span>
        </span>
      </div>
    </header>
  );

  // no garden to show yet: still loading, unreachable, or there is no character to live in it
  if (!state || !state.character) {
    return (
      <div className="w-full space-y-4 pb-28">
        {hud}
        <div className={`${card} mx-auto flex max-w-xl flex-col items-center gap-3 p-8 text-center`} aria-busy={loading}>
          {loading && !state ? (
            <p className="text-sm font-semibold text-[var(--text-secondary)]">Đang mở nông trại...</p>
          ) : !state ? (
            <>
              <AlertCircle className="h-8 w-8 text-rose-600" aria-hidden />
              <p className="text-sm text-[var(--text-secondary)]">{error ?? 'Chưa kết nối được máy chủ, bạn vui lòng thử lại.'}</p>
              <button type="button" onClick={() => { void reload(); farm.reload(); }} className={farmPrimary}><RefreshCw className="h-3.5 w-3.5" aria-hidden /> Thử lại</button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Tạo nhân vật trước, rồi quay lại làm vườn nhé.</p>
              <button type="button" onClick={() => toPlayground('companion')} className={farmPrimary}>Tạo nhân vật <ArrowRight className="h-3.5 w-3.5" aria-hidden /></button>
            </>
          )}
        </div>
      </div>
    );
  }

  const { character, pet, inventory, stars } = state;
  const crops = farm.farm?.crops ?? [];
  const emptyPlots = farm.farm?.plots.filter((p) => p.unlocked && !p.crop).map((p) => p.slot) ?? [];
  const sowTarget = pickedPlot !== null && emptyPlots.includes(pickedPlot) ? pickedPlot : (emptyPlots[0] ?? null);
  const farmBusy = busy || farm.busy;

  const act = async (action: () => Promise<boolean>, done: string) => {
    setFarmError(null);
    const ok = await action();
    if (ok) {
      setToast(done);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 2500);
    }
    return ok;
  };
  /** Does something to a bed and, when it worked, shows it on that bed. */
  const tend = async (slot: number, kind: NonNullable<PlotEffect>['kind'], action: () => Promise<boolean>, done: string) => {
    const ok = await act(action, done);
    if (ok) setEffect((prev) => ({ slot, kind, n: (prev?.n ?? 0) + 1 }));
    return ok;
  };
  const plant = (crop: Crop) => {
    if (sowTarget !== null) void tend(sowTarget, 'plant', () => farm.plant(sowTarget, crop.id), `Đã gieo ${crop.name} vào ô ${sowTarget + 1}`);
  };
  const harvest = async (plot: PlotView) => {
    const name = crops.find((c) => c.id === plot.crop?.cropId)?.name ?? 'nông sản';
    if (await tend(plot.slot, 'harvest', () => farm.harvest(plot.slot), `Đã thu hoạch ${name}`)) setTab('produce');
  };
  const eat = async (crop: Crop) => {
    if (!(await act(() => farm.eat(crop.id), 'Nhân vật ăn ngon quá!'))) return;
    setReaction((prev) => ({ kind: 'eat', n: (prev?.n ?? 0) + 1 }));
    setMeal((prev) => ({ cropId: crop.id, n: (prev?.n ?? 0) + 1 }));
    setDelighted(true);
    if (delightTimer.current) clearTimeout(delightTimer.current);
    delightTimer.current = setTimeout(() => setDelighted(false), 4000);
  };
  const buy = (crop: Crop) => void act(() => farm.buySeed(crop.id), `Đã mua hạt ${crop.name}`);

  const onTabKey = (e: React.KeyboardEvent, index: number) => {
    const next = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const i = (next + TABS.length) % TABS.length;
    setTab(TABS[i].id);
    tabRefs.current[i]?.focus();
  };

  return (
    // the bottom padding keeps the last rows clear of the floating chat button
    <div className="w-full space-y-4 pb-28 animate-fade-up">
      {hud}

      {createPortal(
        <div role="status" aria-live="polite" aria-atomic="true" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
          {toast && (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-[var(--bg-card)] px-4 py-2.5 text-sm font-bold text-emerald-700 shadow-lg dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" aria-hidden />
              <span>{toast}</span>
            </div>
          )}
        </div>,
        document.body,
      )}

      {(farmError || error) && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-light)] px-4 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-200">
          <span>{farmError ?? error}</span>
          <button type="button" aria-label="Đóng thông báo lỗi" onClick={() => { setFarmError(null); clearError(); }} className={`cursor-pointer rounded-xl p-2 hover:bg-rose-500/15 ${farmFocus}`}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7 2xl:col-span-8">
          <section aria-label="Khu vườn" className={SCENERY}>
            <Sky />
            <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:items-end">
              <div className="relative flex shrink-0 items-end justify-center gap-1">
                {meal && <span key={meal.n} className="farm-meal" aria-hidden="true"><FarmArt markup={cropSvg(meal.cropId)} className="h-full w-full" /></span>}
                <CharacterFigure preset={character.preset} outfit={character.outfit} mood={delighted ? 'happy' : character.mood} name={character.name} animated reaction={reaction} className="w-28 shrink-0 2xl:w-44" />
                {pet && <PetFigure kind={pet.kind} mood={pet.mood} name={pet.name} animated className="h-20 w-20 shrink-0 2xl:h-28 2xl:w-28" />}
              </div>
              <div className="w-full min-w-0 flex-1">
                <Garden
                  farm={farm.farm}
                  failed={farm.failed}
                  busy={farmBusy}
                  stars={stars}
                  selected={tab === 'seeds' ? sowTarget : null}
                  onPick={(slot) => { setPickedPlot(slot); setTab('seeds'); }}
                  onUnlock={(slot) => void tend(slot, 'unlock', () => farm.unlock(slot), `Đã mở ô ${slot + 1}`)}
                  onHarvest={(plot) => void harvest(plot)}
                  onTestGrow={(slot) => void tend(slot, 'grow', () => farm.testGrow(slot), 'Cây đã lớn thêm một nấc')}
                  effect={effect}
                  onReload={farm.reload}
                />
              </div>
            </div>
          </section>

          <ol aria-label="Các giai đoạn của cây" className={`${card} flex flex-wrap items-center justify-center gap-x-2 gap-y-2 px-4 py-2.5`}>
            {STAGES.map((stage, i) => (
              <li key={stage.label} className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden />}
                <FarmArt markup={stage.art} className="h-9 w-12" />
                {stage.label}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-3 lg:col-span-5 2xl:col-span-4">
          <section className={`${card} p-4`}>
            <div role="tablist" aria-label="Các mục của nông trại" className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5">
              {TABS.map(({ id, label, Icon }, index) => (
                <button
                  key={id}
                  ref={(el) => { tabRefs.current[index] = el; }}
                  type="button"
                  role="tab"
                  id={`farm-tab-${id}`}
                  aria-selected={tab === id}
                  aria-controls={`farm-panel-${id}`}
                  tabIndex={tab === id ? 0 : -1}
                  onClick={() => setTab(id)}
                  onKeyDown={(e) => onTabKey(e, index)}
                  className={`inline-flex min-h-11 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-extrabold transition-colors ${farmFocus} ${tab === id ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
            <div role="tabpanel" id={`farm-panel-${tab}`} aria-labelledby={`farm-tab-${tab}`} className="-mx-1 mt-3 px-1 py-1">
              {tab === 'seeds' && <SeedBag crops={crops} inventory={inventory} stars={stars} target={sowTarget} busy={farmBusy} onPlant={plant} onBuy={buy} />}
              {tab === 'produce' && <ProduceList crops={crops} inventory={inventory} busy={farmBusy} onSell={(crop) => void act(() => farm.sell(crop.id), `Đã bán 1 ${crop.name}, +${crop.sellPrice} sao`)} onEat={(crop) => void eat(crop)} />}
              {tab === 'shop' && <SeedShop crops={crops} inventory={inventory} stars={stars} busy={farmBusy} onBuy={buy} />}
            </div>
          </section>
          <FarmSummary farm={farm.farm} rules={state.rules} />
        </div>
      </div>
    </div>
  );
}
