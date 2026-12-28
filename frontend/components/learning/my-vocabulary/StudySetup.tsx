"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Folder,
  Gamepad2,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { MyVocabularyWord, VocabularyFolder } from '@/lib/myVocabApi';
import type { QuizType, StudyMode, StudyScope, VocabProgress, WordCountOption } from '@/lib/vocabStudy';
import { Select } from '@/components/ui/Select';
import { useT } from '@/lib/i18n/useT';
import type { SynonymTestMode } from './StudySessionView';

const MODES: {
  key: StudyMode;
  title: string;
  desc: string;
}[] = [
  { key: 'flashcard', title: 'Flashcard', desc: 'Lật thẻ xem nghĩa, đánh giá 4 mức nhớ' },
  { key: 'quiz', title: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án đúng' },
  { key: 'typing', title: 'Luyện gõ', desc: 'Nhìn nghĩa rồi gõ lại từ' },
  { key: 'listening', title: 'Nghe & Viết', desc: 'Nghe phát âm và gõ lại đúng chính tả' },
];

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9F1239]';

export interface StudySetupProps {
  loading: boolean;
  progress: VocabProgress;
  languageName: string;
  phoneticsLabel: string;
  audioAvailable: boolean;

  resume: {
    position: number;
    total: number;
    mode: StudyMode;
    onResume: () => void;
    onDiscard: () => void;
  } | null;

  mode: StudyMode;
  onMode: (mode: StudyMode) => void;
  quizPossible: boolean;

  folders: VocabularyFolder[];
  shownFolders: VocabularyFolder[];
  selectedFolderIds: number[];
  onSelectFolders: (ids: number[]) => void;
  includeUnassigned: boolean;
  onIncludeUnassigned: (value: boolean) => void;
  unassignedCount: number;
  folderQuery: string;
  onFolderQuery: (value: string) => void;

  scope: StudyScope;
  onScope: (scope: StudyScope) => void;
  folderWordCount: number;
  readyCount: number;
  deckSize: number;
  countOptions: readonly WordCountOption[];
  shownCount: WordCountOption;
  onCount: (value: WordCountOption) => void;
  wordsWithoutMeaning: number;

  isReversed: boolean;
  onReversed: (value: boolean) => void;
  showPhonetics: boolean;
  onPhonetics: (value: boolean) => void;
  isShuffled: boolean;
  onShuffled: (value: boolean) => void;
  quizType: QuizType;
  onQuizType: (value: QuizType) => void;
  synonymTestMode: SynonymTestMode;
  onSynonymTestMode: (value: SynonymTestMode) => void;

  previewWords?: MyVocabularyWord[];
  onBack?: () => void;
  onStart: () => void;
}

function ModeMiniPreview({ mode }: { mode: StudyMode }) {
  if (mode === 'flashcard') {
    return (
      <div className="relative flex h-24 w-full items-center justify-center">
        <div className="h-14 w-28 -rotate-6 rounded-xl border border-stone-200 bg-white/80 shadow-xs" />
        <div className="absolute flex h-14 w-28 rotate-2 items-center justify-between rounded-xl border border-stone-200/90 bg-white px-3 shadow-sm">
          <span className="text-xs font-extrabold text-[#1F1215]">Word</span>
          <span className="text-xs font-bold text-[#9F1239]">→</span>
        </div>
      </div>
    );
  }
  if (mode === 'quiz') {
    return (
      <div className="flex h-24 w-full flex-col justify-center gap-1.5 px-6">
        <div className="flex h-4 items-center justify-between rounded-md border border-stone-200/80 bg-white px-2">
          <span className="h-1.5 w-12 rounded-full bg-stone-200" />
          <span className="text-[9px] font-bold text-stone-400">A</span>
        </div>
        <div className="flex h-4 items-center justify-between rounded-md border border-emerald-300 bg-emerald-50 px-2">
          <span className="h-1.5 w-14 rounded-full bg-emerald-500/60" />
          <Check className="h-2.5 w-2.5 text-emerald-600" />
        </div>
        <div className="flex h-4 items-center justify-between rounded-md border border-stone-200/80 bg-white px-2">
          <span className="h-1.5 w-10 rounded-full bg-stone-200" />
          <span className="text-[9px] font-bold text-stone-400">C</span>
        </div>
      </div>
    );
  }
  if (mode === 'typing') {
    return (
      <div className="flex h-24 w-full flex-col items-center justify-center gap-2 px-5">
        <div className="flex h-7 w-full items-center gap-1 rounded-lg border border-stone-300/80 bg-white px-2.5 shadow-2xs">
          <span className="text-[11px] font-bold text-[#1F1215]">eff</span>
          <span className="h-3.5 w-0.5 animate-pulse bg-[#9F1239]" />
        </div>
        <div className="flex gap-1">
          {['E', 'F', 'C', 'T'].map((k) => (
            <span
              key={k}
              className="flex h-4 w-5 items-center justify-center rounded border border-stone-200 bg-white text-[9px] font-bold text-stone-500 shadow-2xs"
            >
              {k}
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-24 w-full items-center justify-center gap-1">
      {[18, 30, 44, 24, 38, 50, 28, 40, 20].map((h, idx) => (
        <span
          key={idx}
          className={`w-1.5 rounded-full ${idx % 3 === 1 ? 'bg-[#D97706]' : 'bg-[#9F1239]'}`}
          style={{ height: `${h}%`, opacity: idx % 2 === 0 ? 0.85 : 0.65 }}
        />
      ))}
    </div>
  );
}

function SwitchToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-xs font-semibold text-[#3D2A2E] sm:text-sm">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
          checked ? 'bg-[#9F1239]' : 'bg-stone-300'
        } ${focusRing}`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
      <span>{label}</span>
    </label>
  );
}

export function StudySetup(p: StudySetupProps) {
  const t = useT();
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!folderMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setFolderMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFolderMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [folderMenuOpen]);

  const previewList = useMemo(() => {
    if (p.previewWords && p.previewWords.length > 0) return p.previewWords;
    return [];
  }, [p.previewWords]);

  useEffect(() => {
    setCardIndex(0);
  }, [previewList.length]);

  const activeWord = previewList.length > 0 ? previewList[cardIndex % previewList.length] : null;

  const folderSummary = useMemo(() => {
    const selected = p.folders.filter((f) => p.selectedFolderIds.includes(f.id));
    if (selected.length === 1 && !p.includeUnassigned) return selected[0].name;
    if (selected.length === 0 && p.includeUnassigned) return 'Chưa phân loại';
    const totalPicked = selected.length + (p.includeUnassigned ? 1 : 0);
    if (totalPicked === 0) return 'Chưa chọn thư mục';
    return `${totalPicked} thư mục đã chọn`;
  }, [p.folders, p.selectedFolderIds, p.includeUnassigned]);

  const heroTitle = useMemo(() => {
    const selected = p.folders.filter((f) => p.selectedFolderIds.includes(f.id));
    if (selected.length === 1 && !p.includeUnassigned) return selected[0].name;
    if (selected.length > 1) return `${selected.length} bộ từ vựng`;
    if (p.includeUnassigned) return 'Từ chưa phân loại';
    return 'Học từ vựng';
  }, [p.folders, p.selectedFolderIds, p.includeUnassigned]);

  const wordStats = useMemo(() => {
    if (previewList.length > 0) {
      const mastered = previewList.filter((w) => w.status === 'mastered').length;
      const learning = previewList.filter((w) => w.status === 'learning').length;
      const fresh = previewList.filter((w) => w.status === 'new').length;
      return { mastered, learning, fresh };
    }
    return {
      mastered: p.progress.mastered,
      learning: p.progress.learning,
      fresh: p.progress.fresh,
    };
  }, [previewList, p.progress]);

  const toggleFolder = (id: number) => {
    if (p.selectedFolderIds.includes(id)) {
      p.onSelectFolders(p.selectedFolderIds.filter((x) => x !== id));
    } else {
      p.onSelectFolders([...p.selectedFolderIds, id]);
    }
  };

  const selectAllFolders = () => {
    p.onSelectFolders(p.folders.filter((f) => f.wordCount > 0).map((f) => f.id));
    if (p.unassignedCount > 0) p.onIncludeUnassigned(true);
  };

  const clearAllFolders = () => {
    p.onSelectFolders([]);
    p.onIncludeUnassigned(false);
  };

  const activeModeMeta = MODES.find((m) => m.key === p.mode) ?? MODES[0];
  const estimatedMinutes = Math.max(1, Math.round(p.deckSize * 0.5));
  const onlyUnmastered = p.scope !== 'all';

  return (
    <div className="min-h-screen w-full rounded-3xl bg-[#FAF5F0] px-4 py-5 sm:px-8 sm:py-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-5">
        {/* 1. Top Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {p.onBack ? (
            <button
              type="button"
              onClick={p.onBack}
              className={`inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#5C4448] transition-colors hover:text-[#9F1239] ${focusRing}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('Quay lại Từ vựng')}</span>
            </button>
          ) : (
            <Link
              href="/vocabulary"
              className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#5C4448] transition-colors hover:text-[#9F1239] ${focusRing}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('Quay lại Từ vựng')}</span>
            </Link>
          )}

          {/* Folder Selector Pill + Multi-Select Popover */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setFolderMenuOpen((v) => !v)}
              aria-expanded={folderMenuOpen}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-200/80 bg-[#FFFDFB] px-4 text-xs font-bold text-[#1F1215] shadow-xs transition-colors hover:border-[#9F1239]/40 sm:text-sm ${focusRing}`}
            >
              <Folder className="h-4 w-4 text-[#9F1239]" aria-hidden="true" />
              <span className="max-w-[200px] truncate">{folderSummary}</span>
              <ChevronDown
                className={`h-4 w-4 text-stone-400 transition-transform ${folderMenuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {folderMenuOpen && (
              <div
                role="dialog"
                aria-label="Chọn bộ thư mục"
                className="absolute right-0 top-12 z-40 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-[#FFFDFB] p-3 shadow-xl"
              >
                <div className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2 text-xs">
                  <span className="font-bold text-[#1F1215]">Chọn thư mục học</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={selectAllFolders}
                      className="cursor-pointer font-bold text-[#9F1239] hover:underline"
                    >
                      Chọn hết
                    </button>
                    <button
                      type="button"
                      onClick={clearAllFolders}
                      className="cursor-pointer font-semibold text-stone-500 hover:text-stone-800"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>

                <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
                  {p.folders.map((f) => {
                    const checked = p.selectedFolderIds.includes(f.id);
                    return (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => toggleFolder(f.id)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                            checked ? 'bg-rose-50/80 text-[#9F1239]' : 'text-[#1F1215] hover:bg-stone-100/70'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked ? 'border-[#9F1239] bg-[#9F1239] text-white' : 'border-stone-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <span className="truncate font-semibold">{f.name}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-stone-500">{f.wordCount} từ</span>
                        </button>
                      </li>
                    );
                  })}
                  {p.unassignedCount > 0 && (
                    <li>
                      <button
                        type="button"
                        onClick={() => p.onIncludeUnassigned(!p.includeUnassigned)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                          p.includeUnassigned
                            ? 'bg-rose-50/80 text-[#9F1239]'
                            : 'text-[#1F1215] hover:bg-stone-100/70'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              p.includeUnassigned
                                ? 'border-[#9F1239] bg-[#9F1239] text-white'
                                : 'border-stone-300 bg-white'
                            }`}
                          >
                            {p.includeUnassigned && <Check className="h-3 w-3" />}
                          </span>
                          <span className="truncate font-semibold">Từ chưa phân loại</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-stone-500">
                          {p.unassignedCount} từ
                        </span>
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Resume unfinished session banner if any */}
        {p.resume && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D97706]/25 bg-[#FEF3C7]/45 px-4 py-2.5 text-xs">
            <span className="font-semibold text-[#78350F]">
              Bạn còn buổi học dở ở câu {p.resume.position}/{p.resume.total}.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={p.resume.onDiscard}
                className="cursor-pointer rounded-lg px-2.5 py-1 font-semibold text-[#78350F] hover:bg-amber-200/50"
              >
                Bỏ qua
              </button>
              <button
                type="button"
                onClick={p.resume.onResume}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#9F1239] px-3 py-1 font-bold text-white hover:bg-[#881337]"
              >
                <RotateCcw className="h-3 w-3" /> Tiếp tục học
              </button>
            </div>
          </div>
        )}

        {/* 2. Hero Bento: Folder Title & Interactive Fanned Index-Card Stack */}
        <section className="relative overflow-hidden rounded-3xl border border-[#8B1A2B]/10 bg-[#F3EAE3] px-6 py-7 sm:px-9 sm:py-8">
          {/* Subtle apricot blossom glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#FDE68A]/25 blur-3xl"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left: Title + Status Pills */}
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-stone-200/70 bg-[#FFFDFB] px-3 py-1 text-xs font-bold text-[#5C4448] shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-[#9F1239]" aria-hidden="true" />
                <span>Học từ vựng · {p.languageName}</span>
              </div>

              <h1 className="font-serif text-[32px] font-bold leading-tight tracking-tight text-[#1F1215] sm:text-[38px]">
                {heroTitle}
              </h1>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-stone-200/80 bg-[#FFFDFB] px-3.5 py-1.5 text-xs font-semibold text-[#3D2A2E]">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  {t('Đã thuộc')} <strong className="tabular-nums">{wordStats.mastered}</strong>
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-1.5 text-xs font-semibold text-[#92400E]">
                  <span className="h-2 w-2 rounded-full bg-[#D97706]" aria-hidden="true" />
                  {t('Đang học')} <strong className="tabular-nums">{wordStats.learning}</strong>
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-stone-200/80 bg-[#FFFDFB] px-3.5 py-1.5 text-xs font-semibold text-[#3D2A2E]">
                  <span className="h-2 w-2 rounded-full bg-stone-300" aria-hidden="true" />
                  {t('Từ mới')} <strong className="tabular-nums">{wordStats.fresh}</strong>
                </span>
              </div>
            </div>

            {/* Right: Fanned Stack of 3 Index Cards (Interactive Preview) */}
            <div className="flex items-center justify-center lg:col-span-5 lg:justify-end">
              <button
                type="button"
                onClick={() => previewList.length > 1 && setCardIndex((i) => (i + 1) % previewList.length)}
                aria-label="Bấm để xem trước thẻ từ tiếp theo"
                title={previewList.length > 1 ? 'Bấm để lướt xem từ tiếp theo' : undefined}
                className={`group relative h-48 w-full max-w-[330px] text-left ${
                  previewList.length > 1 ? 'cursor-pointer' : 'cursor-default'
                } ${focusRing}`}
              >
                {/* Back Card 1 */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 -rotate-6 rounded-2xl border border-stone-200/80 bg-[#FFFDFB]/80 shadow-sm transition-transform duration-300 group-hover:-rotate-8"
                />
                {/* Back Card 2 */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rotate-4 rounded-2xl border border-stone-200/90 bg-[#FFFDFB]/95 shadow-sm transition-transform duration-300 group-hover:rotate-6"
                />
                {/* Front Ruled Index Card */}
                <div
                  className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/90 bg-[#FFFDFB] p-5 shadow-md"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(transparent, transparent 27px, rgba(159, 18, 57, 0.06) 28px)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    <span>
                      {previewList.length > 0
                        ? `Thẻ ${(cardIndex % previewList.length) + 1} / ${previewList.length}`
                        : 'Xem trước thẻ'}
                    </span>
                    {previewList.length > 1 && (
                      <span className="text-[#9F1239] opacity-80 group-hover:opacity-100">
                        Bấm để lật →
                      </span>
                    )}
                  </div>

                  {p.loading ? (
                    <div className="flex flex-1 items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-[#9F1239]" />
                    </div>
                  ) : activeWord ? (
                    <div className="my-auto space-y-1">
                      <p className="truncate text-2xl font-extrabold tracking-tight text-[#1F1215]">
                        {activeWord.word}
                      </p>
                      {(activeWord.ipa || activeWord.reading) && (
                        <p className="text-xs font-medium text-[#9F1239]">
                          {activeWord.ipa || activeWord.reading}
                        </p>
                      )}
                      <p className="line-clamp-2 pt-1 text-sm font-semibold text-[#5C4448]">
                        {activeWord.meaning || 'Chưa có nghĩa tiếng Việt'}
                      </p>
                    </div>
                  ) : (
                    <div className="my-auto text-sm font-medium text-stone-400">
                      Chưa có từ vựng trong lựa chọn hiện tại.
                    </div>
                  )}

                  <div className="h-1 w-10 rounded-full bg-[#FDE68A]" aria-hidden="true" />
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* 3. 4 Study Modes Grid with Mini UI Previews */}
        <section aria-label="Chọn chế độ học" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {MODES.map((m) => {
            const selected = p.mode === m.key;
            const disabled = m.key === 'quiz' && !p.quizPossible;
            return (
              <button
                key={m.key}
                type="button"
                disabled={disabled}
                onClick={() => p.onMode(m.key)}
                aria-pressed={selected}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-[#FFFDFB] text-left shadow-xs transition-all ${
                  disabled
                    ? 'cursor-not-allowed border-stone-200/60 opacity-50'
                    : selected
                      ? 'cursor-pointer border-[#9F1239] ring-1 ring-[#9F1239] shadow-md'
                      : 'cursor-pointer border-stone-200/80 hover:border-[#9F1239]/40 hover:shadow-sm'
                } ${focusRing}`}
              >
                <div className="relative w-full border-b border-stone-200/60 bg-[#F7F1EB]">
                  <ModeMiniPreview mode={m.key} />
                  {selected && (
                    <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#9F1239] text-white shadow-xs">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="p-4">
                  <p className="text-sm font-extrabold text-[#1F1215]">{t(m.title)}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#6E5A5D]">{m.desc}</p>
                </div>
              </button>
            );
          })}
        </section>

        {/* 4. Floating Session Bar */}
        <footer className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200/80 bg-[#FFFFFF] px-6 py-4 shadow-sm lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <SwitchToggle
              checked={p.isShuffled}
              onChange={p.onShuffled}
              label={t('Xáo trộn thứ tự')}
            />
            <SwitchToggle
              checked={onlyUnmastered}
              onChange={(next) => p.onScope(next ? 'learning' : 'all')}
              label={t('Chỉ ôn từ chưa thuộc')}
            />
            <Select
              value={p.shownCount}
              onChange={(val) => p.onCount(val as WordCountOption)}
              options={[
                { value: 'all', label: `Tất cả từ (${p.readyCount})` },
                ...p.countOptions.map((opt) => ({ value: opt, label: `${opt} từ` })),
              ]}
              ariaLabel="Số từ muốn học"
              variant="filter"
              className="w-40 shrink-0 [&>button]:!h-9 [&>button]:!min-h-9 [&>button]:!rounded-xl [&>button]:!border [&>button]:!border-stone-200 [&>button]:!bg-[#FAF5F0] [&>button]:!text-xs [&>button]:!font-bold [&>button]:!text-[#1F1215] sm:[&>button]:!text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link
              href={(() => {
                const selectedOne = p.selectedFolderIds.length === 1 && !p.includeUnassigned
                  ? p.folders.find((f) => f.id === p.selectedFolderIds[0])
                  : null;
                const qs = new URLSearchParams();
                if (selectedOne) qs.set('folder', selectedOne.name);
                if (onlyUnmastered) qs.set('due', 'true');
                const str = qs.toString();
                return str ? `/vocabulary/review?${str}` : '/vocabulary/review';
              })()}
              className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#9F1239]/25 bg-[#FAF5F0] px-5 text-sm font-bold text-[#9F1239] transition-colors hover:border-[#9F1239]/50 hover:bg-rose-50/70 ${focusRing}`}
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span>{t('Chơi game')}</span>
            </Link>
            <button
              type="button"
              disabled={p.deckSize === 0 || p.loading}
              onClick={p.onStart}
              className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#9F1239] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#881337] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 ${focusRing}`}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{t('Bắt đầu học')}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
