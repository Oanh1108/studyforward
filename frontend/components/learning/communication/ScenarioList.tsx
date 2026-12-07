"use client";

import React, { useState } from 'react';
import { Briefcase, ChevronRight, Coffee, Hand, Hotel, MapPin, Plane, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { SCENARIOS, type Level, type Scenario } from '@/lib/communication/conversation';
import { focusRing } from '../dictation/PracticeParts';

export const SCENARIO_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'coffee-shop': Coffee,
  airport: Plane,
  hotel: Hotel,
  interview: Briefcase,
  shopping: ShoppingBag,
  meeting: Hand,
  restaurant: UtensilsCrossed,
  directions: MapPin,
};

const FILTERS: ('all' | Level)[] = ['all', 'A2', 'B1', 'B2'];

export function ScenarioList({ unfinished, onOpen }: { unfinished: Set<string>; onOpen: (scenario: Scenario) => void }) {
  const [level, setLevel] = useState<'all' | Level>('all');
  const shown = SCENARIOS.filter((s) => level === 'all' || s.level === level);

  return (
    <div className="space-y-6 animate-fade-up">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Luyện giao tiếp AI</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Đóng vai trong tình huống thật, nói hoặc gõ, được góp ý ngay.</p>
        </div>
        <div role="group" aria-label="Lọc theo trình độ" className="inline-flex gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={level === f}
              onClick={() => setLevel(f)}
              className={`min-h-9 rounded-full px-4 text-sm font-semibold ${focusRing} ${level === f ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              {f === 'all' ? 'Tất cả' : f}
            </button>
          ))}
        </div>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {shown.map((s) => {
          const Icon = SCENARIO_ICONS[s.id];
          const running = unfinished.has(s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                className={`group flex h-full w-full flex-col rounded-2xl border bg-[var(--bg-card)] p-5 text-left transition-colors hover:border-[var(--brand)] ${focusRing} ${running ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}
              >
                <span className="flex w-full items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-bold text-[var(--text-secondary)]">{s.level}</span>
                </span>
                <span className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{s.tag}</span>
                <span className="mt-1 text-base font-bold text-[var(--text-primary)]">{s.title}</span>
                <span className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{s.desc}</span>
                <span className="mt-auto flex w-full items-center justify-between pt-4 text-sm font-bold text-[var(--brand-text)]">
                  <span className="text-xs">{running ? '● Đang trò chuyện dở' : ''}</span>
                  <span className="inline-flex items-center gap-1">
                    {running ? 'Tiếp tục' : 'Bắt đầu'} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
