"use client";

import React, { useState } from 'react';
import { ChevronUp } from 'lucide-react';
import type { FocusMode } from '@/lib/focus/modes';
import { useT } from '@/lib/i18n/useT';
import { STUDIO_SPACES } from './types';

interface SpaceDockProps {
  activeId: FocusMode;
  collapsed: boolean;
  hidden: boolean;
  onSelect: (id: FocusMode) => void;
}

export function SpaceDock({ activeId, collapsed, hidden, onSelect }: SpaceDockProps) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);

  if (hidden) return <div className="h-6" aria-hidden="true" />;

  const activeSpace = STUDIO_SPACES.find((s) => s.id === activeId) ?? STUDIO_SPACES[0];

  if (collapsed && !expanded) {
    return (
      <div className="relative z-20 flex justify-center px-3 pb-4 sm:px-6 sm:pb-5">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[rgba(18,18,22,0.58)] px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-lg transition-all hover:bg-white/20"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
          <span>{t(activeSpace.name)}</span>
          <span className="text-white/50">·</span>
          <span className="text-white/80">{t('Đổi không gian')}</span>
          <ChevronUp className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <nav
      aria-label={t('Chuyển không gian học')}
      className="relative z-20 flex flex-col items-center gap-2 px-3 pb-4 sm:px-6 sm:pb-5"
    >
      {collapsed && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="cursor-pointer rounded-full border border-white/15 bg-[rgba(18,18,22,0.58)] px-3 py-1 text-[11px] font-semibold text-white/80 backdrop-blur-lg hover:text-white"
        >
          {t('Thu gọn')}
        </button>
      )}
      <div className="flex max-w-full items-center gap-2 overflow-x-auto rounded-2xl border border-white/15 bg-[rgba(18,18,22,0.58)] p-2 shadow-2xl backdrop-blur-lg">
        {STUDIO_SPACES.map((space) => {
          const active = space.id === activeId;
          return (
            <button
              key={space.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onSelect(space.id);
                if (collapsed) setExpanded(false);
              }}
              className={`group relative flex w-28 shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-all sm:w-36 ${
                active
                  ? 'border-white shadow-[0_0_16px_rgba(255,255,255,0.3)] ring-1 ring-white/60'
                  : 'border-white/10 opacity-80 hover:border-white/40 hover:opacity-100'
              }`}
            >
              <div className="relative h-14 w-full overflow-hidden sm:h-16">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={space.image}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute inset-x-2 bottom-1.5">
                  <p className="truncate text-[11px] font-extrabold text-white sm:text-xs">{t(space.name)}</p>
                  <p className="truncate text-[9px] font-medium text-white/75 sm:text-[10px]">{t(space.hint)}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
