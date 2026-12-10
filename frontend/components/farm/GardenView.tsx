"use client";

import React from 'react';
import type { FarmState } from '@/lib/farmSystem';
import type { PlotWithProgress } from './types';

export interface GardenViewProps {
  farmState: FarmState;
  plotsWithProgress: PlotWithProgress[];
  readyCropsCount: number;
  unwateredCropsCount: number;
  handleOpenPlantModal: (plotId: number) => void;
  handleWater: (plotId: number) => void;
  handleWaterAll: () => void;
  handleOrganicFert: (plotId: number) => void;
  handleSuperFert: (plotId: number) => void;
  handleHarvest: (plotId: number) => void;
  handleHarvestAll: () => void;
  handleUnlockPlot: (plotId: number) => void;
}

export function GardenView({
  farmState,
  plotsWithProgress,
  readyCropsCount,
  unwateredCropsCount,
  handleOpenPlantModal,
  handleWater,
  handleWaterAll,
  handleOrganicFert,
  handleSuperFert,
  handleHarvest,
  handleHarvestAll,
  handleUnlockPlot,
}: GardenViewProps) {
  return (
    <div className="w-full space-y-4">
      {/* Quick Actions Ribbon */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white/70 dark:bg-zinc-900/70 border border-[var(--border)] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🚜</span>
          <span className="text-xs sm:text-sm font-extrabold">
            {readyCropsCount > 0 ? (
              <span className="text-amber-600 dark:text-amber-400 animate-pulse">
                ✨ Có {readyCropsCount} cây chín mọng đã sẵn sàng thu hoạch!
              </span>
            ) : (
              <span>Cây đang phát triển xanh tốt trên các luống đất màu mỡ.</span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {unwateredCropsCount > 0 && (
            <button
              type="button"
              onClick={handleWaterAll}
              className="px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-extrabold text-xs shadow-xs active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>💧</span>
              <span>Tưới tất cả ({unwateredCropsCount})</span>
            </button>
          )}

          {readyCropsCount > 0 && (
            <button
              type="button"
              onClick={handleHarvestAll}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-md shadow-amber-500/25 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer animate-bounce"
            >
              <span>✨</span>
              <span>Thu hoạch tất cả ({readyCropsCount})</span>
            </button>
          )}

          {/* Stash of Fertilizers */}
          <div className="flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-xl bg-[var(--bg-muted)] border border-[var(--border)]">
            <span title="Phân bón sinh học (-50% thời gian lớn)">🧪 {farmState.fertilizerOrganic}</span>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <span title="Phân bón thần tốc (Chín tức thì)">⚡ {farmState.fertilizerSuper}</span>
          </div>
        </div>
      </div>

      {/* Farm Soil Grid (12 Plots) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {plotsWithProgress.map((plot) => {
          if (!plot.isUnlocked) {
            return (
              <div
                key={plot.id}
                className="p-5 rounded-3xl border-2 border-dashed border-amber-500/40 bg-amber-50/20 dark:bg-amber-950/10 flex flex-col items-center justify-center text-center gap-3 transition-all min-h-[220px]"
              >
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-2xl">
                  🔒
                </div>
                <div className="space-y-0.5">
                  <div className="font-extrabold text-sm text-amber-800 dark:text-amber-300">
                    Mảnh đất #{plot.id}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">Cần khai hoang thêm đất canh tác</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnlockPlot(plot.id)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs shadow-md shadow-amber-500/25 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Mở đất</span>
                  <span className="font-mono bg-white/20 px-1.5 py-0.5 rounded-md">
                    ⭐ {plot.unlockCost}
                  </span>
                </button>
              </div>
            );
          }

          // Plot is unlocked
          const isEmpty = !plot.cropId;
          const isReady = plot.progress.isReady;

          return (
            <div
              key={plot.id}
              className={`relative p-4 rounded-3xl border-2 transition-all flex flex-col justify-between min-h-[220px] shadow-xs group ${
                isEmpty
                  ? "bg-amber-100/50 dark:bg-amber-950/20 border-amber-300/60 dark:border-amber-900/60 hover:border-emerald-500"
                  : isReady
                  ? "bg-gradient-to-b from-amber-100/70 to-emerald-100/60 dark:from-amber-950/30 dark:to-emerald-950/30 border-amber-400 dark:border-amber-600 ring-2 ring-amber-400/30"
                  : "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/30 hover:border-emerald-500/60"
              }`}
            >
              {/* Plot Header */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-[var(--border)]">
                <span className="font-bold text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                  <span>🌱</span> Ô #{plot.id}
                </span>
                {plot.crop && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                      isReady
                        ? "bg-amber-500 text-white animate-bounce"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {isReady ? "✨ CHÍN RỒI" : `${plot.progress.remainingSeconds}s`}
                  </span>
                )}
              </div>

              {/* Plot Center Stage */}
              <div className="flex-1 flex flex-col items-center justify-center py-3 text-center">
                {isEmpty ? (
                  <div
                    onClick={() => handleOpenPlantModal(plot.id)}
                    className="w-full flex flex-col items-center justify-center gap-2 cursor-pointer group-hover:scale-105 transition-transform"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-amber-200/50 dark:bg-amber-900/40 border border-amber-400/40 flex items-center justify-center text-3xl shadow-inner">
                      🪴
                    </div>
                    <span className="font-extrabold text-xs text-amber-800 dark:text-amber-300">
                      Đất trống • Bấm để gieo hạt
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5 w-full flex flex-col items-center">
                    {/* Animated Crop Graphic */}
                    <div
                      className={`text-5xl transition-transform ${
                        isReady
                          ? "scale-125 animate-bounce drop-shadow-md"
                          : plot.progress.stage === "growing"
                          ? "scale-105"
                          : "scale-90 opacity-80"
                      }`}
                    >
                      {isReady
                        ? plot.crop?.icon
                        : plot.progress.stage === "growing"
                        ? "🌿"
                        : "🌱"}
                    </div>

                    <div className="font-black text-sm">{plot.crop?.name}</div>

                    {/* Progress bar */}
                    <div className="w-full max-w-[160px] h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isReady
                            ? "bg-amber-500"
                            : "bg-gradient-to-r from-emerald-500 to-green-500"
                        }`}
                        style={{ width: `${plot.progress.progressPercent}%` }}
                      />
                    </div>

                    <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1.5">
                      <span>{plot.isWatered ? "💧 Đã tưới" : "⚠️ Cần tưới"}</span>
                      <span>•</span>
                      <span>+{plot.crop?.harvestYield} {plot.crop?.icon}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Plot Actions Footer */}
              <div className="pt-2 border-t border-[var(--border)] flex items-center gap-1.5">
                {isEmpty ? (
                  <button
                    type="button"
                    onClick={() => handleOpenPlantModal(plot.id)}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-extrabold text-xs shadow-xs cursor-pointer active:scale-95 transition-all"
                  >
                    Gieo hạt giống 🌱
                  </button>
                ) : isReady ? (
                  <button
                    type="button"
                    onClick={() => handleHarvest(plot.id)}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:scale-[1.02] text-white font-black text-xs shadow-md shadow-amber-500/25 cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>✨</span>
                    <span>Thu hoạch (+{plot.crop?.harvestYield} {plot.crop?.name})</span>
                  </button>
                ) : (
                  <div className="w-full flex items-center gap-1">
                    {/* Water button */}
                    <button
                      type="button"
                      onClick={() => handleWater(plot.id)}
                      disabled={plot.isWatered}
                      className={`flex-1 py-1.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1 transition-all ${
                        plot.isWatered
                          ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 cursor-default"
                          : "bg-blue-500 hover:bg-blue-600 text-white cursor-pointer active:scale-95 shadow-xs"
                      }`}
                    >
                      <span>💧</span>
                      <span>{plot.isWatered ? "Đã tưới" : "Tưới nước"}</span>
                    </button>

                    {/* Organic Fertilizer button */}
                    <button
                      type="button"
                      onClick={() => handleOrganicFert(plot.id)}
                      className="p-1.5 rounded-xl bg-purple-500 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer active:scale-95 transition-all shadow-xs"
                      title="Bón phân sinh học: Giảm 50% thời gian lớn (-50%)"
                    >
                      🧪
                    </button>

                    {/* Super Fertilizer button */}
                    <button
                      type="button"
                      onClick={() => handleSuperFert(plot.id)}
                      className="p-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer active:scale-95 transition-all shadow-xs"
                      title="Phân bón thần tốc: Chín tức thì ngay lập tức!"
                    >
                      ⚡
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
