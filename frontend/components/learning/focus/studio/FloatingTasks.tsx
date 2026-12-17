"use client";

import React, { useState } from 'react';
import { Check, Crosshair, Plus, Trash2, X } from 'lucide-react';
import type { QuickTask } from './types';

interface FloatingTasksProps {
  tasks: QuickTask[];
  activeGoal: string;
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onPin: (text: string) => void;
  onClose: () => void;
}

const QUICK_SUGGESTIONS = [
  'Làm 30 câu Part 5',
  'Nghe 1 bài Part 3',
  'Ôn 20 từ vựng mới',
];

export function FloatingTasks({
  tasks,
  activeGoal,
  onAdd,
  onToggle,
  onDelete,
  onPin,
  onClose,
}: FloatingTasksProps) {
  const [draft, setDraft] = useState('');

  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.done).length;
  const progressPct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const normalizedGoal = activeGoal.trim().toLowerCase();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft('');
  };

  return (
    <aside
      aria-label="Việc cần làm trong phiên"
      className="w-full rounded-3xl border border-white/15 bg-[rgba(18,18,22,0.72)] p-4 text-white shadow-2xl backdrop-blur-xl md:w-[290px] lg:w-[310px]"
    >
      {/* Header tiến độ */}
      <div className="mb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-white/90">Việc cần làm</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-300">
              {doneCount}/{total}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thẻ việc cần làm"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Thanh progress bar mảnh */}
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ việc cần làm"
          className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Ô nhập liệu */}
      <form onSubmit={submit} className="mb-3 flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Thêm việc mới..."
          aria-label="Nội dung việc cần làm"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:border-emerald-400/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Thêm việc"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-zinc-900 transition-all hover:bg-emerald-300 disabled:cursor-default disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {/* Danh sách đầu việc hoặc gợi ý nhanh */}
      {tasks.length === 0 ? (
        <div className="space-y-1.5 pt-0.5">
          <p className="px-0.5 text-[11px] font-medium text-white/50">Gợi ý thêm nhanh:</p>
          {QUICK_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onAdd(suggestion)}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-3 py-2 text-left text-xs font-medium text-white/75 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-white"
            >
              <span className="truncate">+ {suggestion}</span>
            </button>
          ))}
        </div>
      ) : (
        <ul className="max-h-52 space-y-1.5 overflow-y-auto pr-0.5 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-track]:bg-transparent">
          {tasks.map((t) => {
            const isPinned = normalizedGoal.length > 0 && normalizedGoal === t.text.trim().toLowerCase();
            return (
              <li
                key={t.id}
                className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs transition-colors ${
                  isPinned
                    ? 'border-emerald-400/40 bg-emerald-500/10'
                    : 'border-transparent bg-white/5 hover:bg-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggle(t.id)}
                  aria-pressed={t.done}
                  aria-label={t.done ? 'Bỏ đánh dấu' : 'Đánh dấu hoàn thành'}
                  className={`flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 ${
                    t.done
                      ? 'border-emerald-400 bg-emerald-400 text-zinc-950'
                      : 'border-white/40 hover:border-emerald-300'
                  }`}
                >
                  {t.done && <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />}
                </button>

                <span
                  className={`min-w-0 flex-1 truncate transition-all duration-200 ${
                    t.done ? 'text-white/40 line-through decoration-white/40' : 'text-white/95'
                  }`}
                  title={t.text}
                >
                  {t.text}
                </span>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onPin(t.text)}
                    aria-pressed={isPinned}
                    aria-label={`Ghim "${t.text}" làm mục tiêu tập trung`}
                    title={isPinned ? 'Đang là mục tiêu tập trung' : 'Ghim làm mục tiêu'}
                    className={`cursor-pointer rounded-lg p-1 transition-all ${
                      isPinned
                        ? 'bg-emerald-400/20 text-emerald-300 opacity-100'
                        : 'text-white/40 opacity-0 hover:bg-white/15 hover:text-emerald-300 group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(t.id)}
                    aria-label="Xóa việc"
                    title="Xóa"
                    className="cursor-pointer rounded-lg p-1 text-white/40 opacity-0 transition-all hover:bg-white/15 hover:text-rose-300 group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
