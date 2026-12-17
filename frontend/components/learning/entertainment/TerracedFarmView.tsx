"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bug, Crosshair, Hammer, Minus, Package, Plus, ScrollText } from 'lucide-react';
import { focusRing } from './ui';
import { FARM_HOTSPOTS, type FarmHotspot } from './farmHotspots';
import { BobiCharacter, type BobiAction } from './BobiCharacter';
import { FarmIntroModal, type FarmProfile } from './FarmIntroModal';

type ToolId = 'build' | 'bag' | 'orders';

const TOOLS: readonly { id: ToolId; label: string; hint: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'build', label: 'Xây dựng', hint: 'Chế độ Xây dựng / Búa', Icon: Hammer },
  { id: 'bag', label: 'Kho đồ', hint: 'Mở Kho đồ', Icon: Package },
  { id: 'orders', label: 'Đơn hàng', hint: 'Mở Bảng Đơn hàng', Icon: ScrollText },
];

export function TerracedFarmView() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [dragging, setDragging] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState<FarmHotspot | null>(null);
  const [debugMode, setDebugMode] = useState(false);
  const [debugPoints, setDebugPoints] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [profile, setProfile] = useState<FarmProfile>({
    character: 'sam',
    playerName: 'Sam',
    farmName: 'Thung Lũng Xanh',
  });
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('farm25d:profile');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FarmProfile>;
        if (parsed && (parsed.character === 'sam' || parsed.character === 'mia')) {
          setProfile({
            character: parsed.character,
            playerName: parsed.playerName || 'Sam',
            farmName: parsed.farmName || 'Thung Lũng Xanh',
            avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : undefined,
          });
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Trạng thái nhân vật Bobi (tọa độ % trên ảnh 16:9)
  const [bobi, setBobi] = useState<{
    x: number;
    y: number;
    facing: 'left' | 'right';
    action: BobiAction;
    walkPhase: number;
    actionPhase: number;
    target: { x: number; y: number } | null;
  }>({
    x: 46,
    y: 54,
    facing: 'right',
    action: 'idle',
    walkPhase: 0,
    actionPhase: 0,
    target: null,
  });

  const bobiRef = useRef({
    x: 46,
    y: 54,
    facing: 'right' as 'left' | 'right',
    action: 'idle' as BobiAction,
    walkPhase: 0,
    actionPhase: 0,
    target: null as { x: number; y: number } | null,
    pendingAction: null as 'water' | 'sickle' | null,
    actionTimer: 0,
  });

  const camRef = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    zoom: 1,
    targetZoom: 1,
    minZoom: 1,
    maxZoom: 2.6,
  });

  const clampPan = useCallback((x: number, y: number, zoom: number) => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    if (!viewport || !stage) return { x, y };
    const maxPanX = Math.max(0, (stage.offsetWidth * zoom - viewport.clientWidth) / 2);
    const maxPanY = Math.max(0, (stage.offsetHeight * zoom - viewport.clientHeight) / 2);
    return {
      x: Math.max(-maxPanX, Math.min(maxPanX, x)),
      y: Math.max(-maxPanY, Math.min(maxPanY, y)),
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  const resetCamera = useCallback(() => {
    const cam = camRef.current;
    cam.targetX = 0;
    cam.targetY = 0;
    cam.targetZoom = 1;
  }, []);

  const zoomBy = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const sx = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    const sy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    const dx = sx - rect.width / 2;
    const dy = sy - rect.height / 2;

    const cam = camRef.current;
    const nextZoom = Math.min(cam.maxZoom, Math.max(cam.minZoom, cam.targetZoom * factor));
    const px = (dx - cam.targetX) / cam.targetZoom;
    const py = (dy - cam.targetY) / cam.targetZoom;
    const clamped = clampPan(dx - px * nextZoom, dy - py * nextZoom, nextZoom);
    cam.targetZoom = nextZoom;
    cam.targetX = clamped.x;
    cam.targetY = clamped.y;
  }, [clampPan]);

  const toggleTool = useCallback(
    (id: ToolId) => {
      setActiveTool((prev) => {
        const next = prev === id ? null : id;
        const found = TOOLS.find((t) => t.id === next);
        if (found) notify(found.hint);
        return next;
      });
    },
    [notify],
  );

  // Vòng lặp camera mượt + phím tắt
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const keys = new Set<string>();
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const cam = camRef.current;

      const b = bobiRef.current;

      // Điều khiển Bobi bằng WASD / Phím mũi tên
      let vx = 0;
      let vy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) vy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) vy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        const speed = 18 * dt; // % mỗi giây
        b.x = Math.min(97, Math.max(3, b.x + (vx / len) * speed));
        b.y = Math.min(94, Math.max(12, b.y + (vy / len) * speed * 1.35));
        if (vx < 0) b.facing = 'left';
        else if (vx > 0) b.facing = 'right';
        b.target = null;
        b.pendingAction = null;
        b.actionTimer = 0;
        b.action = 'walk';
        b.walkPhase += dt * 12;
      } else if (b.target) {
        const dx = b.target.x - b.x;
        const dy = b.target.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.7) {
          b.x = b.target.x;
          b.y = b.target.y;
          b.target = null;
          if (b.pendingAction) {
            b.action = b.pendingAction;
            b.actionTimer = 1.4;
            b.pendingAction = null;
          } else {
            b.action = 'idle';
          }
        } else {
          const speed = 20 * dt;
          b.x = Math.min(97, Math.max(3, b.x + (dx / dist) * speed));
          b.y = Math.min(94, Math.max(12, b.y + (dy / dist) * speed));
          if (dx < -0.1) b.facing = 'left';
          else if (dx > 0.1) b.facing = 'right';
          b.action = 'walk';
          b.walkPhase += dt * 12;
        }
      } else if (b.actionTimer > 0) {
        b.actionTimer -= dt;
        b.actionPhase += dt;
        if (b.actionTimer <= 0) {
          b.action = 'idle';
          b.actionTimer = 0;
        }
      } else {
        b.action = 'idle';
        b.actionPhase += dt;
      }

      setBobi({
        x: b.x,
        y: b.y,
        facing: b.facing,
        action: b.action,
        walkPhase: b.walkPhase,
        actionPhase: b.actionPhase,
        target: b.target,
      });

      const clamped = clampPan(cam.targetX, cam.targetY, cam.targetZoom);
      cam.targetX = clamped.x;
      cam.targetY = clamped.y;

      cam.x += (cam.targetX - cam.x) * 0.18;
      cam.y += (cam.targetY - cam.y) * 0.18;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.18;

      if (stageRef.current) {
        stageRef.current.style.transform = `translate(calc(-50% + ${cam.x.toFixed(2)}px), calc(-50% + ${cam.y.toFixed(2)}px)) scale(${cam.zoom.toFixed(4)})`;
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keys.add(e.code);
      if (e.code === 'KeyR') {
        resetCamera();
        notify('Đã đặt lại góc nhìn');
      } else if (e.code === 'Space') {
        e.preventDefault();
        bobiRef.current.target = null;
        bobiRef.current.action = 'water';
        bobiRef.current.actionTimer = 1.4;
        notify('Bobi đang tưới nước');
      } else if (e.code === 'KeyE') {
        bobiRef.current.target = null;
        bobiRef.current.action = 'sickle';
        bobiRef.current.actionTimer = 1.2;
        notify('Bobi đang dùng liềm');
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        zoomBy(1.15);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        zoomBy(0.87);
      } else if (e.code === 'Digit1') {
        toggleTool('build');
      } else if (e.code === 'Digit2') {
        toggleTool('bag');
      } else if (e.code === 'Digit3') {
        toggleTool('orders');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    viewport.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      cancelAnimationFrame(rafId);
      viewport.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [clampPan, notify, resetCamera, toggleTool, zoomBy]);

  // Kéo thả bản đồ & phân biệt click vs drag
  const dragState = useRef({ active: false, moved: false, startX: 0, startY: 0, camX: 0, camY: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragState.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camX: camRef.current.targetX,
      camY: camRef.current.targetY,
    };
    setDragging(true);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragState.current.active) return;
      const dx = e.clientX - dragState.current.startX;
      const dy = e.clientY - dragState.current.startY;
      if (Math.hypot(dx, dy) > 4) dragState.current.moved = true;
      const clamped = clampPan(
        dragState.current.camX + dx,
        dragState.current.camY + dy,
        camRef.current.targetZoom,
      );
      camRef.current.targetX = clamped.x;
      camRef.current.targetY = clamped.y;
    };
    const onUp = () => {
      if (!dragState.current.active) return;
      dragState.current.active = false;
      setDragging(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [clampPan]);

  const getStagePercent = (e: React.MouseEvent) => {
    if (!stageRef.current) return null;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.min(97, Math.max(3, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(94, Math.max(12, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) return;
    const pt = getStagePercent(e);
    if (!pt) return;
    if (debugMode) {
      const coord = `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      setDebugPoints((prev) => [...prev.slice(-5), coord]);
      notify(`Tọa độ: ${coord} (đã ghi lại)`);
      return;
    }
    // Click lên nền đất bất kỳ để Bobi đi tới đó
    bobiRef.current.target = pt;
    bobiRef.current.pendingAction = null;
  };

  const handleHotspotClick = (spot: FarmHotspot, e: React.MouseEvent) => {
    if (dragState.current.moved) return;
    if (debugMode) return; // Khi bật debug, ưu tiên lấy tọa độ %
    e.stopPropagation();
    setSelectedHotspot(spot);
    const pt = getStagePercent(e);
    bobiRef.current.target = pt ?? spot.labelPos;
    bobiRef.current.pendingAction =
      spot.category === 'Trồng trọt' ? 'water' : spot.category === 'Vườn cây' ? 'sickle' : null;
    notify(`Bobi đang đi tới ${spot.name}`);
  };

  const hoveredSpot = FARM_HOTSPOTS.find((h) => h.id === hoveredId) ?? null;

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      className={`relative h-dvh w-screen overflow-hidden bg-[#4c7a34] touch-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Stage 16:9 luôn phủ kín màn hình mà vẫn giữ đúng tỷ lệ */}
      <div
        ref={stageRef}
        onClick={handleStageClick}
        className="absolute left-1/2 top-1/2 aspect-video w-[max(100vw,calc(100dvh*16/9))] max-w-none origin-center select-none"
        style={{ transform: 'translate(-50%, -50%) scale(1)' }}
      >
          {/* Lớp 1: Ảnh nền bản đồ vẽ tay giữ nguyên tỷ lệ 16:9 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/farm-map.jpg"
            alt="Bản đồ nông trại sườn đồi bậc thang"
            draggable={false}
            className="block h-full w-full select-none object-cover"
          />

          {/* Lớp 2: Vùng tương tác trong suốt (Hotspots & Hitboxes theo %) */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-label="Các khu vực tương tác trên nông trại"
          >
            {FARM_HOTSPOTS.map((spot) => {
              const isHovered = hoveredId === spot.id;
              const isSelected = selectedHotspot?.id === spot.id;
              return (
                <polygon
                  key={spot.id}
                  points={spot.points}
                  onMouseEnter={() => setHoveredId(spot.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === spot.id ? null : cur))}
                  onClick={(e) => handleHotspotClick(spot, e)}
                  className={debugMode ? 'cursor-crosshair' : 'cursor-pointer transition-all duration-150'}
                  fill={
                    isSelected
                      ? 'rgba(255, 240, 150, 0.22)'
                      : isHovered
                        ? 'rgba(255, 248, 200, 0.16)'
                        : debugMode
                          ? 'rgba(56, 189, 248, 0.14)'
                          : 'transparent'
                  }
                  stroke={
                    isSelected
                      ? 'rgba(255, 224, 102, 0.98)'
                      : isHovered
                        ? 'rgba(255, 248, 200, 0.95)'
                        : debugMode
                          ? 'rgba(14, 165, 233, 0.85)'
                          : 'transparent'
                  }
                  strokeWidth={isHovered || isSelected ? 0.45 : debugMode ? 0.3 : 0}
                  strokeDasharray={debugMode && !isHovered ? '1 0.8' : undefined}
                />
              );
            })}
          </svg>

          {/* Điểm đích khi click chuột */}
          {bobi.target && (
            <div
              style={{ left: `${bobi.target.x}%`, top: `${bobi.target.y}%` }}
              className="pointer-events-none absolute z-10 h-6 w-10 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-amber-200 bg-amber-300/30"
            />
          )}

          {/* Lớp 3: Nhân vật Bobi / Mia 2.5D */}
          <BobiCharacter
            character={profile.character}
            x={bobi.x}
            y={bobi.y}
            facing={bobi.facing}
            action={bobi.action}
            walkPhase={bobi.walkPhase}
            actionPhase={bobi.actionPhase}
          />

          {/* Nhãn nổi khi hover hoặc bật Debug */}
          {(hoveredSpot || debugMode) &&
            FARM_HOTSPOTS.filter((s) => debugMode || s.id === hoveredSpot?.id).map((spot) => (
              <div
                key={`lbl-${spot.id}`}
                style={{ left: `${spot.labelPos.x}%`, top: `${spot.labelPos.y}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[#b88b58] bg-[#fffaee]/95 px-2.5 py-0.5 text-[11px] font-bold text-[#4a2e16] shadow-md"
              >
                {spot.name}
              </div>
            ))}
        </div>

        {/* Thanh trạng thái góc trên */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-wrap items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              title="Đổi nhân vật hoặc tên nông trại"
              className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-[#b88b58] bg-[#fffaee]/95 px-3 py-1 text-left text-xs font-bold text-[#4a2e16] shadow-md hover:bg-white"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">5</span>
              <div>
                <div className="leading-tight">Cấp 5 · {profile.farmName}</div>
                <div className="mt-0.5 h-1.5 w-20 overflow-hidden rounded-full bg-[#e6d5bc]">
                  <div className="h-full w-2/3 rounded-full bg-emerald-500" />
                </div>
              </div>
            </button>
            <div className="flex items-center gap-1.5 rounded-full border-2 border-[#b88b58] bg-[#fffaee]/95 px-3 py-1.5 text-xs font-extrabold text-[#4a2e16] shadow-md">
              <span aria-hidden>🪙</span>
              <span>2.450</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border-2 border-[#b88b58] bg-[#fffaee]/95 px-3 py-1.5 text-xs font-extrabold text-[#4a2e16] shadow-md">
              <span aria-hidden>💎</span>
              <span>38</span>
            </div>
            <div className="flex items-center gap-2 rounded-full border-2 border-[#b88b58] bg-[#fffaee]/95 px-3 py-1 text-xs font-bold text-[#4a2e16] shadow-md">
              <span aria-hidden>⚡</span>
              <div>
                <div className="leading-tight">45/50</div>
                <div className="mt-0.5 h-1.5 w-14 overflow-hidden rounded-full bg-[#e6d5bc]">
                  <div className="h-full w-[90%] rounded-full bg-amber-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Điều khiển Zoom + Reset + Công tắc Debug tọa độ */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={debugMode}
              onClick={() => {
                setDebugMode((v) => !v);
                setDebugPoints([]);
              }}
              title="Bật/tắt Debug tọa độ % khi click lên ảnh"
              className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-bold shadow-md transition-colors ${
                debugMode
                  ? 'border-sky-600 bg-sky-500 text-white'
                  : 'border-[#b88b58] bg-[#fffaee]/95 text-[#4a2e16] hover:bg-white'
              } ${focusRing}`}
            >
              <Bug className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Debug tọa độ</span>
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.18)}
              aria-label="Phóng to"
              title="Phóng to (+)"
              className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl border-2 border-[#b88b58] bg-[#fffaee]/95 text-[#4a2e16] shadow-md hover:bg-white ${focusRing}`}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.84)}
              aria-label="Thu nhỏ"
              title="Thu nhỏ (-)"
              className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl border-2 border-[#b88b58] bg-[#fffaee]/95 text-[#4a2e16] shadow-md hover:bg-white ${focusRing}`}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => {
                resetCamera();
                notify('Đã đặt lại góc nhìn');
              }}
              aria-label="Đặt lại góc nhìn"
              title="Đặt lại góc nhìn (R)"
              className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl border-2 border-[#b88b58] bg-[#fffaee]/95 text-[#4a2e16] shadow-md hover:bg-white ${focusRing}`}
            >
              <Crosshair className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        {/* Bảng hiển thị tọa độ % khi bật Debug */}
        {debugMode && (
          <div className="absolute left-3 top-16 z-10 max-w-xs rounded-2xl border border-sky-400/60 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 font-bold text-sky-300">
              <span>Debug tọa độ (% ảnh)</span>
              {debugPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDebugPoints([])}
                  className="cursor-pointer text-[11px] text-slate-300 underline hover:text-white"
                >
                  Xóa
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-300">
              Click lên ảnh để lấy cặp <code className="text-sky-200">x,y</code> cho polygon.
            </p>
            {debugPoints.length > 0 && (
              <code className="mt-1.5 block select-text break-all rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-amber-300">
                {debugPoints.join(' ')}
              </code>
            )}
          </div>
        )}

        {/* Toast thông báo */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-full bg-[#2d2010]/90 px-4 py-1.5 text-xs font-bold text-[#fff8ea] shadow-lg"
          >
            {toast}
          </div>
        )}

        {/* Thanh công cụ góc dưới */}
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-2 border-[#b88b58] bg-[#fffaee]/95 px-3 py-1.5 shadow-lg">
          {TOOLS.map(({ id, label, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTool(id)}
                className={`flex min-w-[74px] cursor-pointer flex-col items-center gap-0.5 rounded-xl border-2 px-3 py-1.5 text-[11px] font-bold text-[#4a2e16] transition-all ${
                  active
                    ? 'border-[#e07a2b] bg-[#ffe3b3] shadow-sm'
                    : 'border-transparent bg-white/70 hover:bg-white'
                } ${focusRing}`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Gợi ý phím tắt gọn nhẹ */}
        <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-xl bg-[#2a1d11]/75 px-3 py-1.5 text-[11px] font-medium text-[#fdf6e3] backdrop-blur-sm md:block">
          WASD / Click: Đi · Space: Tưới · E: Liềm · Kéo/Cuộn: Camera · R: Reset
        </div>

        {/* Màn hình chào mừng & chọn nhân vật */}
        {showIntro && (
          <FarmIntroModal
            initialProfile={profile}
            onStart={(next) => {
              setProfile(next);
              setShowIntro(false);
              try {
                window.localStorage.setItem('farm25d:profile', JSON.stringify(next));
              } catch {
                // ignore
              }
              notify(`Chào mừng ${next.playerName} đến với ${next.farmName}!`);
            }}
          />
        )}
    </div>
  );
}
