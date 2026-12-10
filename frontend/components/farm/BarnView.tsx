"use client";

import React from 'react';
import { FARM_CROPS,  } from '@/lib/farmSystem';
import type { FarmState } from '@/lib/farmSystem';
import type { FarmTab } from './types';

export interface BarnViewProps {
  farmState: FarmState;
  totalBarnCropsCount: number;
  handleSellCrop: (cropId: string) => void;
  handleSellAll: () => void;
  setActiveTab: (tab: FarmTab) => void;
}

export function BarnView({
  farmState,
  totalBarnCropsCount,
  handleSellCrop,
  handleSellAll,
  setActiveTab,
}: BarnViewProps) {
  return (
    <div className="w-full max-w-4xl space-y-5">
      <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-[var(--border)] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🌾</span>
          <div>
            <h3 className="font-black text-sm sm:text-base">Kho Nông Sản (Silo)</h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Nông sản thu hoạch được lưu trữ tại đây. Hãy xuất kho bán lấy lượng sao ⭐ khổng lồ!
            </p>
          </div>
        </div>

        {totalBarnCropsCount > 0 && (
          <button
            type="button"
            onClick={handleSellAll}
            className="px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-600 via-green-600 to-lime-600 hover:scale-105 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/25 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>💰</span>
            <span>Bán Tất Cả Nông Sản Lấy Sao ⭐</span>
          </button>
        )}
      </div>

      {totalBarnCropsCount === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] text-center space-y-3">
          <div className="text-5xl">🌾</div>
          <div className="space-y-1">
            <div className="font-extrabold text-base">Kho nông sản hiện đang trống</div>
            <p className="text-xs text-[var(--text-muted)]">
              Hãy vào Khu Vườn để gieo hạt, tưới nước và thu hoạch nông sản đầu tiên của bạn!
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("farm")}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
          >
            Đến Khu Vườn Trồng Cây →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {FARM_CROPS.map((crop) => {
            const count = farmState.inventory[crop.id] || 0;
            if (count <= 0) return null;
            const totalSellValue = count * crop.sellPricePerUnit;

            return (
              <div
                key={crop.id}
                className="p-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xs flex flex-col justify-between gap-3 hover:border-emerald-500 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="text-4xl p-2 rounded-2xl bg-[var(--bg-subtle)]">
                    {crop.icon}
                  </div>
                  <div className="flex-1">
                    <div className="font-black text-sm">{crop.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Số lượng trong kho: <strong className="text-emerald-600">{count}</strong>
                    </div>
                    <div className="text-xs font-black text-amber-500 mt-0.5">
                      Giá trị: ⭐ {totalSellValue.toLocaleString()} sao
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSellCrop(crop.id)}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                >
                  <span>Bán hết ({count} {crop.name}) → +{totalSellValue.toLocaleString()} ⭐</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
