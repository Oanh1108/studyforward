"use client";

import React from 'react';
import { Check, PanelLeft, Search, SquarePen, Star } from 'lucide-react';
import type { StudyNote } from '@/lib/notesApi';
import type { NoteCategory } from '@/lib/notesFilter';
import { useAuth } from '@/lib/authContext';
import { UI_LOCALE } from '@/lib/i18n';
import { useT } from '@/lib/i18n/useT';
import { DRAWERS, formatShortTime, parseNoteDoc } from './noteDoc';
import { focusRing } from './noteStyle';

interface NotesListPaneProps {
  drawer: NoteCategory | 'all';
  notes: StudyNote[];
  selectedId: number | null;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (id: number) => void;
  onCreateBlank: () => void;
  sidebarCollapsed?: boolean;
  onOpenSidebar: () => void;
  hiddenOnMobile: boolean;
}

export function NotesListPane({
  drawer,
  notes,
  selectedId,
  search,
  onSearchChange,
  onSelect,
  onCreateBlank,
  sidebarCollapsed = false,
  onOpenSidebar,
  hiddenOnMobile,
}: NotesListPaneProps) {
  const t = useT();
  const { currentLanguage } = useAuth();
  const drawerLabel = t(DRAWERS.find((d) => d.id === drawer)?.label ?? 'Tất cả ghi chú');

  const sorted = [...notes].sort((a, b) => {
    const docA = parseNoteDoc(a);
    const docB = parseNoteDoc(b);
    if (docA.pinned !== docB.pinned) return docA.pinned ? -1 : 1;
    return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
  });

  return (
    <section
      aria-label={t('Danh sách ghi chú')}
      className={`h-full w-full shrink-0 flex-col border-r border-zinc-100 bg-[#FAFAFB] md:w-[308px] ${
        hiddenOnMobile ? 'hidden md:flex' : 'flex'
      }`}
    >
      {/* Header: PanelLeft (mobile/tablet) + Tên ngăn + Tạo trang mới */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-100 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label={t('Mở ngăn ghi chú')}
            title={t('Mở ngăn ghi chú')}
            className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 ${
              sidebarCollapsed ? '' : 'lg:hidden'
            } ${focusRing}`}
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h2 className="truncate text-[16px] font-semibold text-zinc-900">{drawerLabel}</h2>
        </div>

        <button
          type="button"
          onClick={onCreateBlank}
          aria-label={t('Tạo trang mới')}
          title={t('Tạo trang mới')}
          className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-50 text-rose-600 transition-colors hover:bg-rose-600 hover:text-white ${focusRing}`}
        >
          <SquarePen className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Ô tìm kiếm */}
      <div className="border-b border-zinc-100 px-3 py-2.5">
        <label className="relative block">
          <span className="sr-only">{t('Tìm kiếm ghi chú')}</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('Tìm tiêu đề, #tag, nội dung...')}
            className="h-10 w-full rounded-lg border border-zinc-200/80 bg-zinc-50 pl-8 pr-2.5 text-[13.5px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-rose-300 focus:bg-white"
          />
        </label>
      </div>

      {/* Danh sách trang ghi chú */}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(24,24,27,0.12)] [&::-webkit-scrollbar-track]:bg-transparent">
        {sorted.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-[13.5px] font-medium text-zinc-400">
              {search.trim() ? t('Không tìm thấy ghi chú phù hợp.') : t('Ngăn này chưa có ghi chú nào.')}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {sorted.map((note) => {
              const doc = parseNoteDoc(note);
              const active = note.id === selectedId;
              const preview =
                doc.body.replace(/\s+/g, ' ').trim() ||
                doc.blocks.find((b) => b.text.trim())?.text.replace(/\s+/g, ' ').trim() ||
                t('Chưa có nội dung...');
              const firstTag = doc.tags[0];
              const time = formatShortTime(note.updatedAt || note.createdAt, UI_LOCALE[currentLanguage]);

              return (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(note.id)}
                    aria-current={active ? 'true' : undefined}
                    className={`relative flex w-full cursor-pointer flex-col gap-1 px-3.5 py-3 text-left transition-colors ${
                      active ? 'bg-rose-50/40' : 'hover:bg-zinc-50'
                    } ${focusRing}`}
                  >
                    {active && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-rose-600" />}

                    <div className="flex items-center justify-between gap-2">
                      <span className={`min-w-0 flex-1 truncate text-[14.5px] font-semibold ${active ? 'text-rose-700' : 'text-zinc-900'}`}>
                        {doc.title || t('Ghi chú chưa đặt tên')}
                      </span>
                      {doc.pinned && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label={t('Đã ghim')} />
                      )}
                    </div>

                    <p className="truncate text-[13px] text-zinc-500">{preview}</p>

                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {firstTag && (
                          <span className="truncate rounded bg-zinc-100 px-1.5 py-0.5 font-semibold text-zinc-600">
                            #{firstTag}
                          </span>
                        )}
                        {doc.mastered && (
                          <span className="inline-flex items-center gap-0.5 font-bold text-emerald-600">
                            <Check className="h-3 w-3" aria-hidden="true" /> {t('Đã nhớ')}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 tabular-nums text-zinc-400">{time}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
