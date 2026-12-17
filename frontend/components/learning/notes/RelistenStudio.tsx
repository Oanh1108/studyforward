"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Headphones, PanelLeft, Pause, Play, Plus, Trash2 } from 'lucide-react';
import type { StudyNote } from '@/lib/notesApi';
import { wordsInNote } from '@/lib/listening/noteWords';
import { AudioFile } from './NoteAudio';
import { categoryOfNote, parseNoteDoc } from './noteDoc';
import { focusRing } from './noteStyle';

interface RelistenStudioProps {
  notes: StudyNote[];
  audioSets: StudyNote[];
  sidebarCollapsed?: boolean;
  onOpenSidebar: () => void;
  onCreateListeningNote: () => void;
  onDeleteAudioSet: (id: number) => void;
  onSelectNote: (id: number) => void;
}

export function RelistenStudio({
  notes,
  audioSets,
  sidebarCollapsed = false,
  onOpenSidebar,
  onCreateListeningNote,
  onDeleteAudioSet,
  onSelectNote,
}: RelistenStudioProps) {
  const [revealAll, setRevealAll] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<number>>(new Set());
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [armedDelete, setArmedDelete] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const listeningNotes = notes.filter((n) => {
    const cat = categoryOfNote(n);
    const doc = parseNoteDoc(n);
    return cat === 'video' || doc.blocks.some((b) => b.kind === 'tip' || b.kind === 'example');
  });

  const isRevealed = (id: number) => revealAll || revealedIds.has(id);

  const toggleReveal = (id: number) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const stopPlayback = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingId(null);
    setProgress(0);
  };

  const togglePlayNote = (id: number, transcript: string) => {
    if (playingId === id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const clean = transcript.trim();
    if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    const estMs = Math.max(1800, clean.split(/\s+/).length * 420);
    const startedAt = Date.now();

    utter.onend = () => stopPlayback();
    utter.onerror = () => stopPlayback();

    setPlayingId(id);
    setProgress(5);
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(96, Math.round(((Date.now() - startedAt) / estMs) * 100));
      setProgress(pct);
    }, 120);

    window.speechSynthesis.speak(utter);
  };

  const hasItems = listeningNotes.length > 0 || audioSets.length > 0;

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-white">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-100 px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Mở ngăn ghi chú"
            title="Mở ngăn ghi chú"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 ${
              sidebarCollapsed ? '' : 'lg:hidden'
            } ${focusRing}`}
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h2 className="text-[16px] font-semibold text-zinc-900">Phòng Nghe lại</h2>
        </div>

        {hasItems && (
          <button
            type="button"
            onClick={() => setRevealAll((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[13px] font-bold text-zinc-700 transition-colors hover:border-rose-300 hover:text-rose-600 ${focusRing}`}
          >
            {revealAll ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{revealAll ? 'Ẩn tất cả transcript' : 'Hiện tất cả transcript'}</span>
          </button>
        )}
      </header>

      {!hasItems ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-3">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Headphones className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-[18px] font-bold text-zinc-900">Chưa có đoạn nghe hay sai nào</p>
            <p className="text-[14px] leading-relaxed text-zinc-500">
              Tạo ghi chú ở mục Video &amp; Luyện nghe hoặc thêm khối Ví dụ / Mẹo nghe để luyện phản xạ nghe trước khi xem chữ.
            </p>
            <button
              type="button"
              onClick={onCreateListeningNote}
              className={`mt-1 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-5 text-[14px] font-bold text-white transition-colors hover:bg-rose-700 ${focusRing}`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Tạo ghi chú luyện nghe
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(24,24,27,0.12)] [&::-webkit-scrollbar-track]:bg-transparent">
          <div className="mx-auto max-w-3xl space-y-6 px-5 py-7 sm:px-8">
              {listeningNotes.length > 0 && (
                <section aria-label="Các đoạn nghe hay sai" className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Đoạn nghe &amp; bẫy cần luyện ({listeningNotes.length})
                  </h3>
                  <ul className="space-y-3">
                    {listeningNotes.map((note) => {
                      const doc = parseNoteDoc(note);
                      const trap = doc.blocks.find((b) => b.kind === 'trap')?.text;
                      const tip = doc.blocks.find((b) => b.kind === 'tip')?.text;
                      const example = doc.blocks.find((b) => b.kind === 'example')?.text;
                      const transcript = example || doc.body || doc.title;
                      const shown = isRevealed(note.id);
                      const playing = playingId === note.id;

                      return (
                        <li
                          key={note.id}
                          className="rounded-2xl border border-zinc-200/80 bg-white p-4 transition-colors hover:border-zinc-300"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-600">
                                {note.targetName || 'Video & Luyện nghe'}
                              </span>
                              <button
                                type="button"
                                onClick={() => onSelectNote(note.id)}
                                className="cursor-pointer text-xs font-bold text-zinc-900 hover:text-rose-600 hover:underline"
                              >
                                {doc.title || 'Ghi chú luyện nghe'}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleReveal(note.id)}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:border-rose-300 hover:text-rose-600 ${focusRing}`}
                            >
                              {shown ? <EyeOff className="h-3 w-3" aria-hidden="true" /> : <Eye className="h-3 w-3" aria-hidden="true" />}
                              <span>{shown ? 'Ẩn chữ' : 'Mở transcript'}</span>
                            </button>
                          </div>

                          {/* Audio player + progress bar */}
                          <div className="mt-3 flex items-center gap-3 rounded-xl bg-zinc-50 px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => togglePlayNote(note.id, transcript)}
                              aria-label={playing ? 'Dừng phát' : 'Phát đoạn nghe'}
                              className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white transition-colors hover:bg-rose-700 ${focusRing}`}
                            >
                              {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />}
                            </button>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200">
                              <div
                                className="h-full rounded-full bg-rose-600 transition-all duration-150"
                                style={{ width: `${playing ? progress : 0}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-zinc-400">
                              {playing ? 'Đang phát' : 'Sẵn sàng'}
                            </span>
                          </div>

                          {(trap || tip) && (
                            <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                              {trap && (
                                <span className="rounded-lg bg-amber-50/80 px-2.5 py-1 font-medium text-amber-800">
                                  Bẫy: {trap}
                                </span>
                              )}
                              {tip && (
                                <span className="rounded-lg bg-sky-50/80 px-2.5 py-1 font-medium text-sky-800">
                                  Mẹo: {tip}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Transcript mờ mặc định */}
                          <div className="mt-3 rounded-xl border border-zinc-100 bg-[#FBFBFB] px-3.5 py-2.5">
                            <p
                              className={`text-sm leading-relaxed text-zinc-800 transition-all duration-200 ${
                                shown ? 'blur-0 select-text' : 'select-none blur-sm'
                              }`}
                            >
                              {transcript}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {audioSets.length > 0 && (
                <section aria-label="Bộ từ vựng đã tạo âm thanh" className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    File nghe từ vựng đã lưu ({audioSets.length})
                  </h3>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {audioSets.map((set) => {
                      const words = wordsInNote(set.content);
                      const name = set.targetName || 'Từ đã ghi chú';
                      const shown = isRevealed(set.id);
                      return (
                        <li key={set.id} className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="truncate text-sm font-bold text-zinc-900">{name}</h4>
                              <p className="text-[11px] text-zinc-400">
                                {words.length} từ · {new Date(set.createdAt).toLocaleDateString('vi-VN')}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleReveal(set.id)}
                                className="cursor-pointer rounded-full border border-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 hover:text-rose-600"
                              >
                                {shown ? 'Ẩn chữ' : 'Mở chữ'}
                              </button>
                              <button
                                type="button"
                                onClick={() => (armedDelete === set.id ? onDeleteAudioSet(set.id) : setArmedDelete(set.id))}
                                onBlur={() => setArmedDelete(null)}
                                aria-label={`Xóa ${name}`}
                                className={`flex h-7 cursor-pointer items-center justify-center rounded-full text-xs font-bold ${
                                  armedDelete === set.id ? 'bg-rose-600 px-2.5 text-white' : 'w-7 text-zinc-400 hover:text-rose-600'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <p className={`text-xs text-zinc-600 transition-all ${shown ? 'blur-0' : 'select-none blur-sm'}`}>
                            {words.join(' · ')}
                          </p>
                          <AudioFile words={words} name={name} />
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
          </div>
        </div>
      )}
    </main>
  );
}
