"use client";

import React from 'react';
import { FARM_CROPS,  } from '@/lib/farmSystem';
import type { FarmState } from '@/lib/farmSystem';

export interface ShopViewProps {
  stars: number;
  farmState: FarmState;
  handleBuySeed: (cropId: string, quantity?: number) => void;
  handleBuySupply: (type: "water" | "organic_fert" | "super_fert") => void;
}

export function ShopView({
  stars,
  farmState,
  handleBuySeed,
  handleBuySupply,
}: ShopViewProps) {
  return (
    <div className="w-full max-w-5xl space-y-6">
      {/* Supplies Row (Nước & Phân bón) */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-[var(--border)] shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🧰</span>
          <h3 className="font-black text-sm sm:text-base">Nông Cụ, Nước Tưới & Phân Bón</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Water Refill */}
          <div className="p-3.5 rounded-2xl border border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center text-2xl">
                💧
              </div>
              <div>
                <div className="font-extrabold text-sm text-blue-700 dark:text-blue-300">Bình Nước Đầy</div>
                <div className="text-[11px] text-[var(--text-muted)]">Bơm đầy 20/20 giọt nước mát</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleBuySupply("water")}
              className="w-full py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1"
            >
              <span>Mua 40 ⭐</span>
            </button>
          </div>

          {/* Organic Fert */}
          <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-purple-50/50 dark:bg-purple-950/20 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center text-2xl">
                🧪
              </div>
              <div>
                <div className="font-extrabold text-sm text-purple-700 dark:text-purple-300">Phân Sinh Học</div>
                <div className="text-[11px] text-[var(--text-muted)]">Rút ngắn 50% thời gian lớn</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleBuySupply("organic_fert")}
              className="w-full py-2 rounded-xl bg-purple-500 hover:bg-purple-600 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1"
            >
              <span>Mua 50 ⭐ (Có: {farmState.fertilizerOrganic})</span>
            </button>
          </div>

          {/* Super Fert */}
          <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center text-2xl">
                ⚡
              </div>
              <div>
                <div className="font-extrabold text-sm text-amber-700 dark:text-amber-300">Phân Thần Tốc</div>
                <div className="text-[11px] text-[var(--text-muted)]">Cây chín và thu hoạch tức thì</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleBuySupply("super_fert")}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1"
            >
              <span>Mua 120 ⭐ (Có: {farmState.fertilizerSuper})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Seeds Catalog */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-[var(--border)] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏪</span>
            <div>
              <h3 className="font-black text-sm sm:text-base">Kho Hạt Giống Nông Nghiệp</h3>
              <p className="text-[11px] text-[var(--text-muted)]">Đổi sao tích lũy từ bài học để mua hạt giống có lợi nhuận cao</p>
            </div>
          </div>
          <div className="text-xs font-black text-amber-500">
            Số dư: ⭐ {stars.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {FARM_CROPS.map((crop) => {
            const isLocked = farmState.level < crop.minFarmLevel;
            const owned = farmState.seedInventory[crop.id] || 0;
            const profit = crop.sellPricePerUnit * crop.harvestYield - crop.seedCost;

            return (
              <div
                key={crop.id}
                className={`p-4 rounded-3xl border flex flex-col justify-between gap-3 transition-all ${
                  isLocked
                    ? "bg-zinc-100 dark:bg-zinc-800/40 opacity-70 border-dashed border-zinc-300 dark:border-zinc-700"
                    : "bg-[var(--bg-card)] border-[var(--border)] hover:border-amber-500 hover:shadow-md"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl p-1.5 rounded-2xl bg-[var(--bg-muted)] shadow-xs">
                      {crop.icon}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      ⏱️ {crop.growTimeSeconds}s
                    </span>
                  </div>

                  <div>
                    <div className="font-black text-sm">{crop.name}</div>
                    <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                      {crop.description}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] text-[11px] space-y-1">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Sản lượng:</span>
                      <strong>+{crop.harvestYield} {crop.icon}</strong>
                    </div>
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-extrabold">
                      <span>Lợi nhuận sao:</span>
                      <span>+{profit} ⭐</span>
                    </div>
                    <div className="flex justify-between text-purple-600 dark:text-purple-400">
                      <span>Kinh nghiệm:</span>
                      <span>+{crop.expPerHarvest} EXP</span>
                    </div>
                  </div>
                </div>

                {isLocked ? (
                  <div className="w-full py-2 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-zinc-500 font-bold text-xs text-center">
                    🔒 Yêu cầu Cấp {crop.minFarmLevel}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-center font-bold text-[var(--text-muted)]">
                      Đang có: {owned} túi hạt
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuySeed(crop.id, 1)}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                    >
                      <span>Mua 1 túi ({crop.seedCost} ⭐)</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
