"use client";

import Link from "next/link";
import { useEffect, useState, useMemo, useCallback } from "react";
import { playFarmSound } from '@/lib/farmSound';
import { GardenView } from '@/components/farm/GardenView';
import { ShopView } from '@/components/farm/ShopView';
import { BarnView } from '@/components/farm/BarnView';
import { EarnView } from '@/components/farm/EarnView';
import type { FarmTab } from '@/components/farm/types';
import { ThemeToggle } from "@/components/ThemeToggle";
import { LogoutButton } from "@/components/LogoutButton";
import {
  FARM_CROPS,
  FarmState,
  getFarmState,
  getFarmStars,
  plantSeedOnPlot,
  waterPlot,
  waterAllPlots,
  applyOrganicFertilizer,
  applySuperFertilizer,
  harvestPlot,
  harvestAllReadyPlots,
  unlockPlot,
  buySeed,
  buySupply,
  refillWaterFree,
  sellCropFromInventory,
  sellAllCropsFromInventory,
  calculatePlotProgress,
  EXP_PER_LEVEL,
} from "@/lib/farmSystem";

const FARM_LEVEL_TITLES: Record<number, string> = {
  1: "Nông Dân Tập Sự",
  2: "Nông Dân Chăm Chỉ",
  3: "Chủ Trang Trại Xanh",
  4: "Bậc Thầy Trồng Trọt",
  5: "Đại Gia Nông Nghiệp Tri Thức",
};

export default function HappyFarmPage() {
  const [stars, setStars] = useState<number>(500);
  const [farmState, setFarmState] = useState<FarmState>(getFarmState());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<FarmTab>("farm");
  const [activePlotForPlanting, setActivePlotForPlanting] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [levelUpModal, setLevelUpModal] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  // Sync state & stars on load and events
  useEffect(() => {
    setStars(getFarmStars());
    setFarmState(getFarmState());

    const handleStarsUpdate = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === "number") setStars(detail);
      else setStars(getFarmStars());
    };

    const handleFarmUpdate = (e: Event) => {
      const detail = (e as CustomEvent<FarmState>).detail;
      if (detail) setFarmState(detail);
      else setFarmState(getFarmState());
    };

    window.addEventListener("farm-stars-updated", handleStarsUpdate);
    window.addEventListener("farm-state-updated", handleFarmUpdate);

    // Timer loop to update crop countdowns
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);

    return () => {
      window.removeEventListener("farm-stars-updated", handleStarsUpdate);
      window.removeEventListener("farm-state-updated", handleFarmUpdate);
      clearInterval(timer);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  // Compute plots with progress
  const plotsWithProgress = useMemo(() => {
    return farmState.plots.map((plot) => {
      const progress = calculatePlotProgress(plot);
      const crop = plot.cropId ? FARM_CROPS.find((c) => c.id === plot.cropId) : null;
      return {
        ...plot,
        progress,
        crop,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmState.plots, tick]);

  // Count ready crops
  const readyCropsCount = useMemo(() => {
    return plotsWithProgress.filter((p) => p.isUnlocked && p.cropId && p.progress.isReady).length;
  }, [plotsWithProgress]);

  // Count unwatered crops
  const unwateredCropsCount = useMemo(() => {
    return plotsWithProgress.filter((p) => p.isUnlocked && p.cropId && !p.isWatered).length;
  }, [plotsWithProgress]);

  // Total crops in barn
  const totalBarnCropsCount = useMemo(() => {
    return Object.values(farmState.inventory).reduce((acc, count) => acc + count, 0);
  }, [farmState.inventory]);

  // Level progress
  const nextExpNeeded = EXP_PER_LEVEL[farmState.level] || 999999;
  const prevExpBase = EXP_PER_LEVEL[farmState.level - 1] || 0;
  const expProgressPercent = Math.min(
    100,
    Math.max(0, ((farmState.exp - prevExpBase) / (nextExpNeeded - prevExpBase)) * 100)
  );

  // Handlers
  const handleOpenPlantModal = (plotId: number) => {
    playFarmSound("click", soundEnabled);
    setActivePlotForPlanting(plotId);
  };

  const handlePlant = (plotId: number, cropId: string) => {
    const res = plantSeedOnPlot(plotId, cropId);
    if (res.success) {
      playFarmSound("plant", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
      setActivePlotForPlanting(null);
    } else {
      showToast(res.message);
    }
  };

  const handleWater = (plotId: number) => {
    const res = waterPlot(plotId);
    if (res.success) {
      playFarmSound("water", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleWaterAll = () => {
    const res = waterAllPlots();
    if (res.success) {
      playFarmSound("water", soundEnabled);
      setFarmState({ ...res.state });
      showToast(`Đã tưới nước cho ${res.wateredCount} ô cây xanh tươi! 💧🌱`);
    } else {
      showToast("Không có ô cây nào cần tưới nước hoặc đã hết nước!");
    }
  };

  const handleOrganicFert = (plotId: number) => {
    const res = applyOrganicFertilizer(plotId);
    if (res.success) {
      playFarmSound("fertilize", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleSuperFert = (plotId: number) => {
    const res = applySuperFertilizer(plotId);
    if (res.success) {
      playFarmSound("fertilize", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleHarvest = (plotId: number) => {
    const res = harvestPlot(plotId);
    if (res.success) {
      playFarmSound("harvest", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
      if (res.didLevelUp && res.newLevel) {
        playFarmSound("levelup", soundEnabled);
        setLevelUpModal(res.newLevel);
      }
    } else {
      showToast(res.message);
    }
  };

  const handleHarvestAll = () => {
    const res = harvestAllReadyPlots();
    if (res.harvestedTotal > 0) {
      playFarmSound("harvest", soundEnabled);
      setFarmState({ ...res.state });
      showToast(`Đã thu hoạch thành công toàn bộ ${res.harvestedTotal} nông sản! (+${res.totalExp} EXP) ✨🌾`);
      if (res.didLevelUp) {
        playFarmSound("levelup", soundEnabled);
        setLevelUpModal(res.state.level);
      }
    } else {
      showToast("Chưa có cây nào chín để thu hoạch!");
    }
  };

  const handleUnlockPlot = (plotId: number) => {
    const res = unlockPlot(plotId);
    if (res.success) {
      playFarmSound("coins", soundEnabled);
      setFarmState({ ...res.state });
      setStars(getFarmStars());
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleBuySeed = (cropId: string, quantity: number = 1) => {
    const res = buySeed(cropId, quantity);
    if (res.success) {
      playFarmSound("coins", soundEnabled);
      setFarmState({ ...res.state });
      setStars(getFarmStars());
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleBuySupply = (type: "water" | "organic_fert" | "super_fert") => {
    const res = buySupply(type);
    if (res.success) {
      playFarmSound("coins", soundEnabled);
      setFarmState({ ...res.state });
      setStars(getFarmStars());
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleRefillWaterFree = () => {
    const res = refillWaterFree();
    if (res.success) {
      playFarmSound("water", soundEnabled);
      setFarmState({ ...res.state });
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleSellCrop = (cropId: string) => {
    const res = sellCropFromInventory(cropId);
    if (res.success) {
      playFarmSound("coins", soundEnabled);
      setFarmState({ ...res.state });
      setStars(getFarmStars());
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  const handleSellAll = () => {
    const res = sellAllCropsFromInventory();
    if (res.success) {
      playFarmSound("coins", soundEnabled);
      setFarmState({ ...res.state });
      setStars(getFarmStars());
      showToast(res.message);
    } else {
      showToast(res.message);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-sky-50 via-amber-50/30 to-emerald-50/40 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950 text-[var(--text-primary)] transition-colors select-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl bg-zinc-900/95 dark:bg-zinc-100/95 text-white dark:text-zinc-900 font-bold text-xs sm:text-sm shadow-2xl backdrop-blur-md flex items-center gap-2.5 animate-bounce">
          <span>🔔</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Level Up Celebration Modal */}
      {levelUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-up">
          <div className="w-full max-w-md p-6 rounded-3xl bg-white dark:bg-zinc-900 border-2 border-amber-500 shadow-2xl text-center space-y-4">
            <div className="text-5xl animate-bounce">🏆🎉</div>
            <div className="space-y-1">
              <span className="text-xs font-black uppercase tracking-wider text-amber-500">Chúc mừng bạn thăng cấp!</span>
              <h2 className="text-2xl font-black bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
                Nông Trại Cấp {levelUpModal}
              </h2>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {FARM_LEVEL_TITLES[levelUpModal] || "Bậc Thầy Nông Dân"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-1 text-left">
              <div className="font-extrabold text-amber-800 dark:text-amber-300">Phần thưởng thăng cấp:</div>
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <span>⭐</span> +{(200 * levelUpModal).toLocaleString()} sao thưởng nóng
              </div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <span>💧</span> Đầy bình nước tưới (20/20)
              </div>
              <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
                <span>🌱</span> Mở khóa giống cây trồng mới trong Cửa Hàng
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLevelUpModal(null)}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-sm shadow-lg shadow-amber-500/25 cursor-pointer active:scale-95 transition-all"
            >
              Tiếp tục canh tác 🌾
            </button>
          </div>
        </div>
      )}

      {/* Plant Seed Selection Modal */}
      {activePlotForPlanting !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-up">
          <div className="w-full max-w-lg p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-emerald-500/30 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🌱</span>
                <div>
                  <h3 className="font-black text-base sm:text-lg">Chọn Hạt Giống Gieo Trồng</h3>
                  <p className="text-xs text-[var(--text-muted)]">Gieo hạt vào Ô đất #{activePlotForPlanting}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePlotForPlanting(null)}
                className="w-8 h-8 rounded-full bg-[var(--bg-muted)] hover:bg-[var(--border)] flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
              {FARM_CROPS.map((crop) => {
                const owned = farmState.seedInventory[crop.id] || 0;
                const isLocked = farmState.level < crop.minFarmLevel;

                return (
                  <div
                    key={crop.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isLocked
                        ? "opacity-60 bg-zinc-100 dark:bg-zinc-800/40 border-dashed border-zinc-300 dark:border-zinc-700"
                        : owned > 0
                        ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-500"
                        : "bg-[var(--bg-card)] border-[var(--border)]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="text-3xl p-1.5 rounded-xl bg-white/80 dark:bg-zinc-800 shrink-0 shadow-xs">
                        {crop.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="font-extrabold text-xs sm:text-sm truncate">{crop.name}</h4>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                            ⏱️ {crop.growTimeSeconds}s
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Thu hoạch: <strong className="text-emerald-600">{crop.harvestYield}x</strong> ({crop.sellPricePerUnit * crop.harvestYield} ⭐)
                        </div>
                        {isLocked ? (
                          <div className="text-[10px] font-bold text-rose-500 mt-1">🔒 Mở ở Cấp {crop.minFarmLevel}</div>
                        ) : (
                          <div className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                            Trong túi: {owned} túi hạt
                          </div>
                        )}
                      </div>
                    </div>

                    {!isLocked && (
                      <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--border)]">
                        {owned > 0 ? (
                          <button
                            type="button"
                            onClick={() => handlePlant(activePlotForPlanting, crop.id)}
                            className="flex-1 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white font-extrabold text-xs cursor-pointer shadow-xs active:scale-95 transition-all"
                          >
                            Gieo ngay (1 túi)
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBuySeed(crop.id, 1)}
                            className="flex-1 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1"
                          >
                            <span>Mua {crop.seedCost} ⭐ & Gieo</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. TOP NAVBAR / FARM PANORAMA HUD                         */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border-b border-[var(--border)] shadow-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Back & Title */}
          <div className="flex items-center gap-3">
            <Link
              href="/vocabulary/review"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-muted)] transition-all text-xs font-bold shadow-2xs group"
              title="Quay lại phòng Ôn tập từ vựng"
            >
              <span className="transition-transform group-hover:-translate-x-0.5">←</span>
              <span className="hidden sm:inline">Phòng Ôn Tập</span>
            </Link>

            <div className="h-5 w-px bg-[var(--border)] hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="text-2xl animate-pulse">🌾</span>
              <div>
                <h1 className="text-sm sm:text-base font-black flex items-center gap-1.5">
                  <span className="bg-gradient-to-r from-emerald-600 via-green-600 to-lime-600 bg-clip-text text-transparent">
                    Nông Trại Tri Thức
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                    Happy Farm
                  </span>
                </h1>
                <p className="text-[10px] text-[var(--text-muted)] hidden md:block">
                  Học từ vựng tích sao ⭐ đổi giống cây, mở đất & chăm sóc nông trại
                </p>
              </div>
            </div>
          </div>

          {/* Right: Currency & Status */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Star Counter */}
            <div
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-yellow-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-400 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-xs cursor-pointer hover:scale-105 transition-all"
              onClick={() => setActiveTab("earn")}
              title="Số sao tích lũy. Bấm để xem cách kiếm thêm sao!"
            >
              <span className="text-sm sm:text-base animate-bounce">⭐</span>
              <span>{stars.toLocaleString()}</span>
              <span className="text-[10px] text-amber-500 font-bold hidden sm:inline">+Kiếm sao</span>
            </div>

            {/* Water Tank */}
            <div
              className="px-2.5 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-blue-500/20 transition-all"
              onClick={handleRefillWaterFree}
              title="Bình nước tưới cây. Bấm để múc nước từ giếng!"
            >
              <span>💧</span>
              <span>{farmState.waterCurrent}/{farmState.waterMax}</span>
              <span className="text-[10px] hidden md:inline text-blue-500 font-extrabold">+Múc</span>
            </div>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="w-9 h-9 rounded-xl border border-[var(--border)] flex items-center justify-center text-sm hover:bg-[var(--bg-muted)] transition-all cursor-pointer"
              title={soundEnabled ? "Tắt âm thanh hiệu ứng" : "Bật âm thanh hiệu ứng"}
            >
              {soundEnabled ? "🔊" : "🔇"}
            </button>

            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. FARM LEVEL & NAVIGATION BAR                            */}
      {/* ======================================================== */}
      <section className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-3 pb-1">
        <div className="p-3 sm:p-4 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-[var(--border)] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Level badge & EXP Bar */}
          <div className="w-full md:w-auto flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-black flex flex-col items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <span className="text-[10px] uppercase leading-none opacity-90">CẤP</span>
              <span className="text-xl leading-none">{farmState.level}</span>
            </div>
            <div className="flex-1 md:w-60 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                  {FARM_LEVEL_TITLES[farmState.level] || "Nông Dân Chăm Chỉ"}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  {farmState.exp} / {nextExpNeeded} EXP
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-green-500 transition-all duration-500"
                  style={{ width: `${expProgressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="w-full md:w-auto flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--bg-muted)]/70 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab("farm")}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "farm"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                  : "hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
              }`}
            >
              <span>🏡</span>
              <span>Khu Vườn</span>
              {readyCropsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400 text-zinc-900 font-extrabold animate-pulse">
                  {readyCropsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("shop")}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "shop"
                  ? "bg-amber-500 text-white shadow-md shadow-amber-500/25"
                  : "hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
              }`}
            >
              <span>🏪</span>
              <span>Cửa Hàng</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("barn")}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "barn"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/25"
                  : "hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
              }`}
            >
              <span>🌾</span>
              <span>Kho Nông Sản</span>
              {totalBarnCropsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-200 text-purple-900 font-extrabold">
                  {totalBarnCropsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("earn")}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "earn"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                  : "hover:bg-[var(--bg-card)] text-[var(--text-secondary)]"
              }`}
            >
              <span>🎓</span>
              <span>Kiếm Sao ⭐</span>
            </button>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. MAIN WORKSPACE / CONTENT TABS                          */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 flex flex-col items-center">
        {/* ====================================================== */}
        {/* VIEW 1: FARM GARDEN (KHU VƯỜN CANH TÁC)                */}
        {/* ====================================================== */}
        {activeTab === "farm" && (
          <GardenView
            farmState={farmState}
            plotsWithProgress={plotsWithProgress}
            readyCropsCount={readyCropsCount}
            unwateredCropsCount={unwateredCropsCount}
            handleOpenPlantModal={handleOpenPlantModal}
            handleWater={handleWater}
            handleWaterAll={handleWaterAll}
            handleOrganicFert={handleOrganicFert}
            handleSuperFert={handleSuperFert}
            handleHarvest={handleHarvest}
            handleHarvestAll={handleHarvestAll}
            handleUnlockPlot={handleUnlockPlot}
          />
        )}

        {/* ====================================================== */}
        {/* VIEW 2: FARM SHOP (CỬA HÀNG HẠT GIỐNG & NÔNG CỤ)       */}
        {/* ====================================================== */}
        {activeTab === "shop" && (
          <ShopView
            stars={stars}
            farmState={farmState}
            handleBuySeed={handleBuySeed}
            handleBuySupply={handleBuySupply}
          />
        )}

        {/* ====================================================== */}
        {/* VIEW 3: BARN / SILO (KHO NÔNG SẢN & BÁN LẤY SAO)        */}
        {/* ====================================================== */}
        {activeTab === "barn" && (
          <BarnView
            farmState={farmState}
            totalBarnCropsCount={totalBarnCropsCount}
            handleSellCrop={handleSellCrop}
            handleSellAll={handleSellAll}
            setActiveTab={setActiveTab}
          />
        )}

        {/* ====================================================== */}
        {/* VIEW 4: EARN STARS (ÔN BÀI ĐỂ KIẾM SAO)                 */}
        {/* ====================================================== */}
        {activeTab === "earn" && (
          <EarnView

          />
        )}
      </main>
    </div>
  );
}
