"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import { Briefcase, ChevronRight, MessagesSquare, Coffee, Hand, Hotel, MapPin, Plane, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { type Level, type Scenario } from '@/lib/communication/conversation';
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

const SCENARIO_IMAGES: Record<string, string> = {
  'coffee-shop': '/images/focus/cafe.jpg',
  airport: '/images/focus/flight.jpg',
  hotel: '/images/speaking/travel.jpg',
  interview: '/images/speaking/work.jpg',
  shopping: '/images/speaking/shopping.jpg',
  meeting: '/images/speaking/intro.jpg',
  restaurant: '/images/speaking/restaurant.jpg',
  directions: '/images/speaking/transport.jpg',
};

const FILTERS: ('all' | Level)[] = ['all', 'A2', 'B1', 'B2'];

export function ScenarioList({ scenarios, unfinished, onOpen }: { scenarios: Scenario[]; unfinished: Set<string>; onOpen: (scenario: Scenario) => void }) {
  const [level, setLevel] = useState<'all' | Level>('all');
  const shown = scenarios.filter((s) => level === 'all' || s.level === level);

  return (
    <div className="space-y-6 animate-fade-up">
      <header className="flex flex-wrap items-center justify-between gap-4 py-1">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Luyện giao tiếp AI</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Đóng vai trong tình huống thật, nói hoặc gõ, được góp ý ngay.</p>
        </div>
        <div role="group" aria-label="Lọc theo trình độ" className="inline-flex gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-2xs">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={level === f}
              onClick={() => setLevel(f)}
              className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors cursor-pointer ${focusRing} ${level === f ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
            >
              {f === 'all' ? 'Tất cả' : f}
            </button>
          ))}
        </div>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {shown.map((s) => {
          const Icon = SCENARIO_ICONS[s.id] ?? MessagesSquare;
          const running = unfinished.has(s.id);
          const cover = SCENARIO_IMAGES[s.id] ?? '/images/speaking/intro.jpg';
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                className={`group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] text-left shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-[var(--shadow-md)] cursor-pointer ${focusRing} ${running ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  <Image
                    src={cover}
                    alt={s.title}
                    width={480}
                    height={300}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-card)]/90 text-[var(--brand-text)] shadow-xs backdrop-blur-xs">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur-xs">
                    {s.level}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{s.tag}</span>
                  <span className="mt-1 text-base font-bold text-[var(--text-primary)]">{s.title}</span>
                  <span className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{s.desc}</span>
                  <span className="mt-auto flex w-full items-center justify-between pt-4 text-sm font-bold text-[var(--brand-text)]">
                    <span className="text-xs">{running ? '● Đang trò chuyện dở' : ''}</span>
                    <span className="inline-flex items-center gap-1">
                      {running ? 'Tiếp tục' : 'Bắt đầu'} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
