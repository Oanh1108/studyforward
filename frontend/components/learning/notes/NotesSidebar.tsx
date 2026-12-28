"use client";

import React from 'react';
import { BookOpen, FileText, FolderOpen, Layers, NotebookPen, PanelLeftClose, PlayCircle, Sparkles, X } from 'lucide-react';
import type { NoteCategory } from '@/lib/notesFilter';
import type { NotesTab } from '@/lib/notesTab';
import { useT } from '@/lib/i18n/useT';
import { DRAWERS, QUICK_TEMPLATES, type QuickTemplate } from './noteDoc';
import { focusRing } from './noteStyle';

interface NotesSidebarProps {
  tab: NotesTab;
  onTabChange: (tab: NotesTab) => void;
  drawer: NoteCategory | 'all';
  onDrawerChange: (drawer: NoteCategory | 'all') => void;
  counts: Record<NoteCategory | 'all', number>;
  audioCount: number;
  masteredCount: number;
  totalCount: number;
  onApplyTemplate: (tpl: QuickTemplate) => void;
  onStartFlashcards: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const DRAWER_ICON: Record<NoteCategory | 'all', React.ComponentType<{ className?: string }>> = {
  all: FolderOpen,
  vocab: Layers,
  video: PlayCircle,
  lesson: BookOpen,
  general: FileText,
};

export function NotesSidebar({
  tab,
  onTabChange,
  drawer,
  onDrawerChange,
  counts,
  audioCount,
  masteredCount,
  totalCount,
  onApplyTemplate,
  onStartFlashcards,
  collapsed = false,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: NotesSidebarProps) {
  const t = useT();
  const progressPct = totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;

  const content = (
    <aside
      aria-label={t('Ngăn ghi chú và điều hướng')}
      className="flex h-full w-[252px] shrink-0 flex-col border-r border-zinc-100 bg-white text-zinc-900"
    >
      {/* Header dọc: Sổ Tay trên 1 dòng, Segmented Ghi chú | Nghe lại full-width bên dưới */}
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-zinc-100 px-3.5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <NotebookPen className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <h1 className="text-[16px] font-bold tracking-tight text-zinc-900">{t('Sổ Tay')}</h1>
          </div>
          <div className="flex items-center gap-1">
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={t('Thu nhỏ ngăn ghi chú')}
                title={t('Thu nhỏ')}
                className={`hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800 lg:flex ${focusRing}`}
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t('Đóng thanh bên')}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 lg:hidden ${focusRing}`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div role="tablist" aria-label={t('Chế độ sổ tay')} className="grid w-full grid-cols-2 rounded-lg bg-zinc-100 p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            onClick={() => {
              onTabChange('notes');
              onCloseMobile();
            }}
            className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-semibold transition-all ${
              tab === 'notes' ? 'bg-white text-rose-600 shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
            } ${focusRing}`}
          >
            {t('Ghi chú')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'audio'}
            onClick={() => {
              onTabChange('audio');
              onCloseMobile();
            }}
            className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-semibold transition-all ${
              tab === 'audio' ? 'bg-white text-rose-600 shadow-2xs' : 'text-zinc-600 hover:text-zinc-900'
            } ${focusRing}`}
          >
            {t('Nghe lại')}{audioCount > 0 ? ` (${audioCount})` : ''}
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-2.5 py-3.5">
        {/* Ngăn ghi chú */}
        <section aria-label={t('Ngăn ghi chú')}>
          <h2 className="mb-1.5 px-2 text-[11.5px] font-semibold uppercase tracking-wider text-zinc-400">
            {t('Ngăn ghi chú')}
          </h2>
          <ul className="space-y-0.5">
            {DRAWERS.map((d) => {
              const Icon = DRAWER_ICON[d.id];
              const active = tab === 'notes' && drawer === d.id;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onTabChange('notes');
                      onDrawerChange(d.id);
                      onCloseMobile();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13.5px] transition-colors ${
                      active
                        ? 'bg-rose-50/80 font-semibold text-rose-600'
                        : 'font-medium text-zinc-700 hover:bg-zinc-200/50 hover:text-zinc-950'
                    } ${focusRing}`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-rose-600' : 'text-zinc-400'}`} />
                    <span className="min-w-0 flex-1 truncate">{t(d.label)}</span>
                    <span className={`tabular-nums text-[12px] ${active ? 'text-rose-600' : 'text-zinc-400'}`}>
                      {counts[d.id]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Mẫu ghi nhanh (gọn nhẹ) */}
        <section aria-label={t('Mẫu ghi nhanh')}>
          <h2 className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {t('Mẫu ghi nhanh')}
          </h2>
          <ul>
            {QUICK_TEMPLATES.map((tpl) => (
              <li key={tpl.id}>
                <button
                  type="button"
                  onClick={() => {
                    onApplyTemplate(tpl);
                    onCloseMobile();
                  }}
                  className={`group flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-rose-600 ${focusRing}`}
                >
                  <span className="text-slate-400 transition-colors group-hover:text-rose-500">+</span>
                  <span className="truncate">{t(tpl.label)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Chân cột: Tiến độ ghi nhớ & Ôn nhanh trước thi (soft-accent) */}
      <div className="space-y-2.5 border-t border-zinc-100 p-3">
        {totalCount > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-zinc-500">{t('Đã ghi nhớ')}</span>
              <span className="font-bold tabular-nums text-zinc-800">
                {t('{mastered} / {total} trang', { mastered: masteredCount, total: totalCount })}
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full rounded-full bg-rose-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={totalCount === 0}
          onClick={() => {
            onStartFlashcards();
            onCloseMobile();
          }}
          className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50 px-3 text-[13.5px] font-semibold text-rose-600 transition-colors ${
            totalCount === 0
              ? 'cursor-not-allowed opacity-65'
              : 'cursor-pointer hover:border-rose-200 hover:bg-rose-100/80'
          } ${focusRing}`}
        >
          <Sparkles className="h-4 w-4 text-rose-600" aria-hidden="true" />
          <span>{t('Ôn nhanh trước thi')}</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {!collapsed && <div className="hidden h-full lg:block">{content}</div>}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/25 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        >
          <div className="h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
}
