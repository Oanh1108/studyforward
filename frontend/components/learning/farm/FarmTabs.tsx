import React from 'react';
import { Clock, Info, Sprout, Utensils } from 'lucide-react';
import { cropSvg } from '@/lib/farm/art';
import { produceItemId, seedItemId, type Crop, type FarmView } from '@/lib/farmApi';
import type { CompanionState } from '@/lib/companionApi';
import { ItemIcon } from '../companion/CompanionArt';
import { FarmArt, farmPrimary, farmQuiet } from './FarmArt';

type Inventory = Record<string, number>;

const row = 'flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between';
const tile = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] p-1.5';
const count = 'rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2 py-0.5 text-xs font-extrabold tabular-nums text-[var(--text-primary)]';

function Empty({ art, title, text }: { art: string; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[var(--brand)]/30 bg-[var(--brand-light)]/50 px-4 py-2.5 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-card)] shadow-sm"><FarmArt markup={art} className="h-7 w-7" /></span>
      <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
      <p className="max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">{text}</p>
    </div>
  );
}

/** Seeds in the bag; sowing goes into the tapped plot, or the first empty one. */
export function SeedBag({ crops, inventory, stars, target, busy, onPlant, onBuy }: { crops: Crop[]; inventory: Inventory; stars: number; target: number | null; busy: boolean; onPlant: (crop: Crop) => void; onBuy: (crop: Crop) => void }) {
  const owned = crops.filter((c) => (inventory[seedItemId(c.id)] ?? 0) > 0);
  if (!owned.length) {
    return (
      <div className="space-y-3">
        <Empty art={cropSvg('carrot')} title="Chưa có hạt giống" text="Mua ngay bên dưới, rồi gieo vào ô đất trống trong vườn." />
        <SeedShop title="Hạt giống đang bán" crops={crops} inventory={inventory} stars={stars} busy={busy} onBuy={onBuy} />
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      <p aria-live="polite" className="text-xs font-semibold text-[var(--text-secondary)]">
        {target === null ? 'Vườn hết ô trống. Thu hoạch hoặc mở thêm ô để gieo tiếp.' : `Sẽ gieo vào ô ${target + 1}. Bấm ô trống khác để đổi.`}
      </p>
      <ul className="space-y-2.5">
        {owned.map((crop) => (
          <li key={crop.id} className={row}>
            <div className="flex items-center gap-3">
              <div className={tile}><FarmArt markup={cropSvg(crop.id)} className="h-9 w-9" /></div>
              <div>
                <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">Hạt {crop.name.toLowerCase()} <span className={count}>x{inventory[seedItemId(crop.id)]}</span></div>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">Chín sau {crop.growMinutes} phút học tập trung</p>
              </div>
            </div>
            <button type="button" onClick={() => onPlant(crop)} disabled={busy || target === null} className={farmPrimary}>
              <Sprout className="h-3.5 w-3.5" aria-hidden /> Gieo
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProduceList({ crops, inventory, busy, onSell, onEat }: { crops: Crop[]; inventory: Inventory; busy: boolean; onSell: (crop: Crop) => void; onEat: (crop: Crop) => void }) {
  const owned = crops.filter((c) => (inventory[produceItemId(c.id)] ?? 0) > 0);
  if (!owned.length) return <Empty art={cropSvg('strawberry')} title="Chưa có nông sản" text="Cây chín thì bấm Thu hoạch, nông sản sẽ nằm ở đây." />;
  return (
    <ul className="space-y-2.5">
      {owned.map((crop) => (
        <li key={crop.id} className={row}>
          <div className="flex items-center gap-3">
            <div className={tile}><FarmArt markup={cropSvg(crop.id)} className="h-9 w-9" /></div>
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">{crop.name} <span className={count}>x{inventory[produceItemId(crop.id)]}</span></div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">+{crop.fullness} độ no · bán được {crop.sellPrice} sao</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onSell(crop)} disabled={busy} className={farmQuiet}>
              <ItemIcon id="star" name="Sao" className="h-3.5 w-3.5" /> Bán lấy Sao
            </button>
            <button type="button" onClick={() => onEat(crop)} disabled={busy} className={farmPrimary}>
              <Utensils className="h-3.5 w-3.5" aria-hidden /> Cho nhân vật ăn
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SeedShop({ title = 'Hạt giống', crops, inventory, stars, busy, onBuy }: { title?: string; crops: Crop[]; inventory: Inventory; stars: number; busy: boolean; onBuy: (crop: Crop) => void }) {
  return (
    <section aria-labelledby="shop-seeds-heading" className="space-y-2">
      <h3 id="shop-seeds-heading" className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
      <div className="grid grid-cols-3 gap-2">
        {crops.map((crop) => {
          const have = inventory[seedItemId(crop.id)] ?? 0;
          return (
            <article key={crop.id} className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 text-center shadow-sm">
              <FarmArt markup={cropSvg(crop.id)} className="h-9 w-9" />
              <div className="text-xs font-extrabold text-[var(--text-primary)]">{crop.name}</div>
              <div className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                <ItemIcon id="star" name="Sao" className="h-3.5 w-3.5" /> {crop.seedPrice} sao
              </div>
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">{have ? `Đang có ${have}` : `${crop.growMinutes} phút`}</div>
              <button type="button" onClick={() => onBuy(crop)} disabled={busy || stars < crop.seedPrice} aria-label={`Mua hạt ${crop.name}`} className={`${farmPrimary} w-full !px-1`}>
                {stars >= crop.seedPrice ? 'Mua' : `Thiếu ${crop.seedPrice - stars}`}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** What is going on in the garden, at a glance, and how stars are earned. */
export function FarmSummary({ farm, rules }: { farm: FarmView | null; rules: CompanionState['rules'] }) {
  const open = farm?.plots.filter((p) => p.unlocked) ?? [];
  const planted = open.filter((p) => p.crop);
  const ripe = planted.filter((p) => p.crop!.stage === 'ripe').length;
  const waiting = planted.filter((p) => p.crop!.stage !== 'ripe').map((p) => p.crop!.minutesLeft);
  const next = ripe ? `${ripe} cây đã chín` : waiting.length ? `Còn ${Math.min(...waiting)} phút học` : 'Chưa gieo cây nào';
  const stat = 'flex items-center gap-2.5 rounded-xl bg-[var(--bg-subtle)] px-3 py-2';

  return (
    <section aria-label="Tình hình nông trại" className="space-y-2.5 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-3.5">
      <div className="grid grid-cols-2 gap-2">
        <div className={stat}>
          <Sprout className="h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden />
          <div>
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">Ô đang trồng</div>
            <div className="text-sm font-extrabold tabular-nums text-[var(--text-primary)]">{farm ? `${planted.length} / ${open.length} ô` : '–'}</div>
          </div>
        </div>
        <div className={stat}>
          <Clock className="h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden />
          <div>
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">{ripe ? 'Chờ thu hoạch' : 'Cây sắp chín'}</div>
            <div className="text-sm font-extrabold tabular-nums text-[var(--text-primary)]">{farm ? next : '–'}</div>
          </div>
        </div>
      </div>
      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)] lg:pr-14">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>Cây lớn theo phút tập trung. {rules.minutesPerStar} phút học = 1 sao; chuỗi từ {rules.streakBonusFrom} ngày thưởng thêm {rules.streakBonusStars} sao mỗi ngày học đầu tiên.</span>
      </p>
    </section>
  );
}
