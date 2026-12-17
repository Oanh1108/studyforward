"use client";

import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, Volume2, X } from 'lucide-react';
import type { StudyNote } from '@/lib/notesApi';
import { categoryOfNote, DRAWERS, parseNoteDoc, speakEnglish } from './noteDoc';
import { focusRing } from './noteStyle';

interface FlashcardReviewModalProps {
  notes: StudyNote[];
  initialIndex?: number;
  onToggleMastered: (noteId: number, nextMastered: boolean) => void;
  onClose: () => void;
}

export function FlashcardReviewModal({
  notes,
  initialIndex = 0,
  onToggleMastered,
  onClose,
}: FlashcardReviewModalProps) {
  const [index, setIndex] = useState(Math.min(Math.max(0, initialIndex), Math.max(0, notes.length - 1)));
  const [flipped, setFlipped] = useState(false);

  if (notes.length === 0) return null;

  const current = notes[index] ?? notes[0];
  const doc = parseNoteDoc(current);
  const drawerLabel = DRAWERS.find((d) => d.id === categoryOfNote(current))?.label ?? 'Ghi chú';
  const speakTarget = doc.blocks.find((b) => b.kind === 'example')?.text || doc.title;

  const go = (delta: number) => {
    setFlipped(false);
    setIndex((i) => (i + delta + notes.length) % notes.length);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ôn nhanh trước thi"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-zinc-200/80 bg-white text-zinc-900 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600">Ôn nhanh trước thi</span>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-zinc-600">
              {index + 1} / {notes.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ôn tập"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 ${focusRing}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Card Body */}
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600">
              {drawerLabel}
            </span>
            <button
              type="button"
              onClick={() => speakEnglish(speakTarget)}
              aria-label="Phát âm tiếng Anh"
              title="Nghe phát âm"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 ${focusRing}`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phát âm</span>
            </button>
          </div>

          <h2 className="text-xl font-black leading-snug text-zinc-900">
            {doc.title || 'Ghi chú chưa đặt tên'}
          </h2>

          {!flipped ? (
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-[#FBFBFB] py-8 text-xs font-bold text-zinc-600 transition-colors hover:border-rose-400 hover:bg-rose-50/40 hover:text-rose-600 ${focusRing}`}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Chạm để xem bẫy &amp; ví dụ</span>
            </button>
          ) : (
            <div className="space-y-2.5 rounded-2xl border border-zinc-100 bg-[#FBFBFB] p-4">
              {doc.blocks.map((b) => (
                <div
                  key={b.id}
                  className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                    b.kind === 'trap'
                      ? 'border-amber-200/80 bg-amber-50/70 text-amber-900'
                      : b.kind === 'tip'
                        ? 'border-sky-200/80 bg-sky-50/70 text-sky-900'
                        : 'border-zinc-200/80 bg-white text-zinc-800'
                  }`}
                >
                  {b.text}
                </div>
              ))}
              {doc.body.trim() && (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-700">{doc.body}</p>
              )}
              {doc.blocks.length === 0 && !doc.body.trim() && (
                <p className="text-xs text-zinc-400">Trang này chưa có giải thích chi tiết.</p>
              )}
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-100 bg-[#FBFBFB] px-5 py-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Thẻ trước"
              className={`inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50 ${focusRing}`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Trước
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Thẻ tiếp theo"
              className={`inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50 ${focusRing}`}
            >
              Tiếp theo <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleMastered(current.id, !doc.mastered);
              if (!doc.mastered && index < notes.length - 1) go(1);
            }}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors ${
              doc.mastered
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'bg-zinc-900 text-white hover:bg-zinc-800'
            } ${focusRing}`}
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{doc.mastered ? 'Đã nhớ ✓' : 'Đã nhớ ✓'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
