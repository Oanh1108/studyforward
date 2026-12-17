"use client";

import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { currentOwner } from '@/lib/dictation/owner';
import { isMode, modeInfo, type FocusMode } from '@/lib/focus/modes';
import { adoptOldFlight, isPaused, loadRun, type Run } from '@/lib/focus/timer';
import { useSessionState } from '@/lib/sessionState';
import { FocusStudio } from './studio/FocusStudio';
import { CompanionPanel } from '../companion/CompanionPanel';
import type { ActiveTab } from '../types';
import './focus-scenes.css';

type Scene = 'hub' | 'companion' | FocusMode;
const sanitizeScene = (raw: unknown): Scene | undefined => (raw === 'hub' || raw === 'companion' || isMode(raw) ? (raw as Scene) : undefined);

/**
 * Sân chơi tập trung: Immersive Focus Studio (Flocus / Lofi.co / LifeAt style)
 * kèm hỗ trợ mở trực tiếp từng phòng khi nhận lời mời (?place=...).
 */
export function FocusPlayground({
  dailyGoalMinutes = 25,
}: {
  onNavigate?: (tab: ActiveTab) => void;
  dailyGoalMinutes?: number;
}) {
  const [scene, setScene, restored] = useSessionState<Scene>('focus:scene', 'hub', sanitizeScene);
  const [running, setRunning] = useState<Run | null>(null);

  useEffect(() => {
    if (!restored || isMode(scene)) return;
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    adoptOldFlight(window.localStorage, owner);
    setRunning(loadRun(window.localStorage, owner));
  }, [restored, scene]);

  // Lời mời từ bạn bè có thể trỏ thẳng tới một không gian cụ thể
  useEffect(() => {
    if (!restored) return;
    const url = new URL(window.location.href);
    const invited = url.searchParams.get('place');
    if (!isMode(invited)) return;
    setScene(invited);
    url.searchParams.delete('place');
    url.searchParams.delete('invite');
    window.history.replaceState(window.history.state, '', url);
  }, [restored, setScene]);

  if (!restored) return <div className="min-h-96" aria-busy="true" />;

  if (scene === 'companion') {
    return (
      <div className="w-full pb-28 animate-fade-up">
        <CompanionPanel
          tabs={
            <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => setScene('hub')}
                className="min-h-9 cursor-pointer rounded-full px-4 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Không gian học
              </button>
            </div>
          }
          session={
            <>
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-secondary)]">
                <span className={`h-2 w-2 rounded-full ${running ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'}`} aria-hidden="true" />
                {running ? `${isPaused(running) ? 'Đang tạm dừng' : 'Đang học'} ở ${modeInfo(running.mode).name.toLowerCase()}` : 'Chưa có phiên học'}
              </span>
              <button
                type="button"
                onClick={() => setScene(running?.mode ?? 'hub')}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--brand)]/40 px-3.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-light)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
              >
                {running ? 'Quay lại phiên học' : 'Vào phiên học'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          }
        />
      </div>
    );
  }

  return <FocusStudio dailyGoalMinutes={dailyGoalMinutes} initialSpace={isMode(scene) ? scene : undefined} />;
}
