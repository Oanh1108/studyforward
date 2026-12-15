import { BookOpen, Layers, Play, StickyNote } from 'lucide-react';
import type { NoteCategory } from '@/lib/notesFilter';

export const CATEGORY: Record<NoteCategory, { label: string; drawer: string; Icon: typeof BookOpen; tint: string; spine: string }> = {
  general: { label: 'Ghi chú chung', drawer: 'Ghi chú chung', Icon: StickyNote, tint: 'bg-amber-500/15 text-amber-800 dark:text-amber-300', spine: 'border-l-amber-400' },
  vocab: { label: 'Từ vựng', drawer: 'Từ vựng & Collocation', Icon: Layers, tint: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300', spine: 'border-l-emerald-400' },
  lesson: { label: 'Bài học', drawer: 'Ngữ pháp & Bài học', Icon: BookOpen, tint: 'bg-[#4a90e2]/15 text-[#1f5fa8] dark:text-[#a8cdf5]', spine: 'border-l-[#7fb2ee]' },
  video: { label: 'Video / Nghe', drawer: 'Video & Luyện nghe', Icon: Play, tint: 'bg-rose-500/15 text-rose-700 dark:text-rose-300', spine: 'border-l-rose-400' },
};

// The page is pastel blue whatever the chosen theme: the app's themes repaint the named blues (sky, blue), so the
// colours are written out.
export const blueFill = 'bg-[#2f6fb8] text-white hover:bg-[#285f9e]';
export const blueTint = 'bg-[#4a90e2]/15 text-[#1f5fa8] dark:text-[#a8cdf5]';
export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f6fb8]';
export const createButton = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 text-sm font-extrabold text-amber-950 shadow-sm transition hover:bg-amber-300 motion-safe:hover:-translate-y-0.5 ${focusRing}`;
export const ghostButton = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`;
export const surface = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
