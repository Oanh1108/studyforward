import React from 'react';
import { Lock, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { bedSvg, ownIds, type BedStage } from '@/lib/farm/art';
import type { FarmView, PlotView } from '@/lib/farmApi';
import { ItemIcon } from '../companion/CompanionArt';
import { FarmArt, farmFocus, farmPrimary } from './FarmArt';
import './farm.css';

const STAGE_LABEL = { empty: 'Đất trống', sprout: 'Nảy mầm', growing: 'Đang lớn', ripe: 'Đã chín', locked: 'Khóa' } as const;

const PILL = 'absolute left-1/2 top-0 z-[1] inline-flex max-w-full -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#1f3d2c] shadow-sm';
/** The strip under a bed that holds its button or progress; the same height for every bed, so rows line up. */
const FOOT = 'flex min-h-11 w-full items-center justify-center';

/** Something that just happened to a bed. Bump `n` to play it again. */
export type PlotEffect = { slot: number; kind: 'plant' | 'grow' | 'harvest' | 'unlock'; n: number } | null;

function Burst({ kind }: { kind: NonNullable<PlotEffect>['kind'] }) {
  return (
    <span className={`farm-burst farm-burst--${kind}`} data-testid="farm-burst" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 9) * Math.PI * 2;
        // drops fall, everything else is thrown up and out
        const x = Math.round(Math.cos(angle) * 46);
        const y = kind === 'grow' ? 18 + (i % 3) * 14 : Math.round(Math.sin(angle) * 34) - 18;
        return <span key={i} style={{ '--x': `${x}px`, '--y': `${y}px`, animationDelay: `${(i % 3) * 60}ms` } as React.CSSProperties} />;
      })}
    </span>
  );
}

/** The bed's picture with its stage written on it. It pops when the stage changes. */
function Bed({ slot, stage, cropId, label, children }: { slot: number; stage: BedStage; cropId?: string; label?: string; children: React.ReactNode }) {
  return (
    <span className="relative block aspect-[4/3] w-full">
      {stage === 'ripe' && <span className="farm-glow absolute inset-0" aria-hidden />}
      <span key={`${stage}-${cropId ?? ''}`} className="farm-art farm-pop absolute inset-0 block">
        <FarmArt markup={ownIds(bedSvg(stage, cropId), `bed${slot}`)} label={label} className="h-full w-full" />
      </span>
      {children}
    </span>
  );
}

interface GardenProps {
  farm: FarmView | null;
  failed: boolean;
  busy: boolean;
  stars: number;
  /** The empty plot waiting for a seed, if the learner tapped one. */
  selected: number | null;
  onPick: (slot: number) => void;
  onUnlock: (slot: number) => void;
  onHarvest: (plot: PlotView) => void;
  onTestGrow: (slot: number) => void;
  onReload: () => void;
  effect?: PlotEffect;
}

/** Six soil beds: empty, sprouting, growing, ripe or still locked. */
export function Garden({ farm, failed, busy, stars, selected, onPick, onUnlock, onHarvest, onTestGrow, onReload, effect = null }: GardenProps) {
  if (!farm) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-card)]/80 p-4 text-center">
        <p className="text-sm font-semibold text-[var(--text-secondary)]">{failed ? 'Không tải được mảnh vườn.' : 'Đang mở mảnh vườn...'}</p>
        {failed && (
          <button type="button" onClick={onReload} className={farmPrimary}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Thử lại
          </button>
        )}
      </div>
    );
  }

  return (
    <ul aria-label="Mảnh vườn" className="grid grid-cols-3 gap-x-2 gap-y-3 pb-1">
      {farm.plots.map((plot) => {
        const crop = plot.crop ? farm.crops.find((c) => c.id === plot.crop!.cropId) : undefined;
        const stage = !plot.unlocked ? 'locked' : (plot.crop?.stage ?? 'empty');
        const name = `Ô ${plot.slot + 1}`;

        return (
          <li key={plot.slot} data-testid={`plot-${plot.slot}`} data-stage={stage} className="relative min-w-0">
            {stage === 'empty' ? (
              <button type="button" onClick={() => onPick(plot.slot)} aria-pressed={selected === plot.slot} aria-label={`${name}: đất trống, bấm để gieo hạt`} className={`farm-lift flex w-full cursor-pointer flex-col items-center gap-1 rounded-2xl pt-1 ${farmFocus} ${selected === plot.slot ? 'bg-white/40 ring-2 ring-white dark:bg-white/10 dark:ring-emerald-300' : ''}`}>
                <Bed slot={plot.slot} stage={stage}>
                  <span className={PILL}>{STAGE_LABEL.empty}</span>
                </Bed>
                <span className={FOOT}>
                  <span className="inline-flex min-h-8 w-full items-center justify-center gap-1 rounded-lg bg-[#24573a] text-[11px] font-extrabold text-white">
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Gieo hạt
                  </span>
                </span>
              </button>
            ) : stage === 'locked' ? (
              <div className="flex flex-col items-center gap-1 pt-1">
                <Bed slot={plot.slot} stage={stage}>
                  <span className={PILL}><Lock className="h-3 w-3 shrink-0" aria-hidden /> {STAGE_LABEL.locked}</span>
                </Bed>
                <span className={FOOT}>
                  <button type="button" onClick={() => onUnlock(plot.slot)} disabled={busy || stars < (plot.unlockPrice ?? 0)} aria-label={`Mở khóa ${name} với ${plot.unlockPrice} sao`} className={`inline-flex min-h-8 w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-amber-100 text-[11px] font-extrabold text-amber-900 hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-80 ${farmFocus}`}>
                    Mở <ItemIcon id="star" name="Sao" className="h-3.5 w-3.5" /> {plot.unlockPrice}
                  </button>
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 pt-1">
                <Bed slot={plot.slot} stage={stage} cropId={plot.crop!.cropId} label={`${name}: ${crop?.name} ${STAGE_LABEL[stage].toLowerCase()}`}>
                  <span className={`${PILL} ${stage === 'ripe' ? '!bg-amber-200' : ''}`}>
                    {stage === 'ripe' && <Sparkles className="h-3 w-3 shrink-0" aria-hidden />}
                    <span className="truncate">{stage === 'ripe' ? `${crop?.name} chín` : STAGE_LABEL[stage]}</span>
                  </span>
                </Bed>
                <div className={FOOT}>
                  {stage === 'ripe' ? (
                    <button type="button" onClick={() => onHarvest(plot)} disabled={busy} className={`${farmPrimary} !min-h-8 w-full !rounded-lg !px-1 !text-[11px]`}>Thu hoạch</button>
                  ) : (
                    <div className="w-full space-y-0.5 rounded-lg bg-white/90 px-1.5 py-1">
                      <div role="progressbar" aria-label={`Tiến độ ${crop?.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(plot.crop!.progress * 100)} className="h-1.5 overflow-hidden rounded-full bg-emerald-900/10">
                        <div className="h-full rounded-full bg-emerald-600 transition-[width] duration-700" style={{ width: `${plot.crop!.progress * 100}%` }} />
                      </div>
                      <p className="truncate text-center text-[10px] font-extrabold leading-tight text-[#1f3d2c]">{crop?.name}</p>
                      <p className="flex items-center justify-center gap-1 whitespace-nowrap text-[10px] font-bold leading-tight tabular-nums text-[#1f3d2c]">
                        {plot.crop!.minutesLeft} phút
                        {farm.testMode && (
                          <button type="button" onClick={() => onTestGrow(plot.slot)} disabled={busy} className={`cursor-pointer rounded border border-dashed border-amber-600 px-1 text-[10px] font-extrabold leading-tight text-amber-800 ${farmFocus}`}>
                            Test +
                          </button>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
            {effect?.slot === plot.slot && <Burst key={effect.n} kind={effect.kind} />}
          </li>
        );
      })}
    </ul>
  );
}
