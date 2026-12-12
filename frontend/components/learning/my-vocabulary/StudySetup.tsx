"use client";

/** The screen before a vocabulary session: the mode first, then which words, with the rest folded away. */

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, ChevronDown, Folder, Headphones, Info, Keyboard, Layers, ListChecks, Lock, Play, Search, SlidersHorizontal } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import type { VocabularyFolder } from '@/lib/myVocabApi';
import type { QuizType, StudyMode, StudyScope, WordCountOption } from '@/lib/vocabStudy';
import type { SynonymTestMode } from './StudySessionView';

const MODES = [
  { key: 'flashcard' as const, Icon: Layers, title: 'Flashcard', desc: 'Lật thẻ xem nghĩa, đánh giá 4 mức nhớ' },
  { key: 'quiz' as const, Icon: ListChecks, title: 'Trắc nghiệm', desc: 'Chọn 1 trong 4 đáp án đúng' },
  { key: 'typing' as const, Icon: Keyboard, title: 'Luyện gõ', desc: 'Nhìn nghĩa rồi gõ lại từ' },
  { key: 'listening' as const, Icon: Headphones, title: 'Nghe & Viết', desc: 'Nghe phát âm và gõ lại đúng chính tả' },
];

const SYNONYM_MODES: { value: SynonymTestMode; label: string }[] = [
  { value: 'none', label: 'Không kiểm tra' },
  { value: 'one', label: 'Nhập một từ' },
  { value: 'all', label: 'Nhập tất cả từ' },
];

const QUIZ_TYPES: { value: QuizType; label: string }[] = [
  { value: 'meaning', label: 'Chọn nghĩa' },
  { value: 'synonym', label: 'Đồng nghĩa' },
  { value: 'antonym', label: 'Trái nghĩa' },
  { value: 'mixed', label: 'Trộn cả 3' },
];

const SCOPES: { value: StudyScope; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'new', label: 'Từ mới' },
  { value: 'learning', label: 'Chưa nhớ' },
  { value: 'due', label: 'Đến hạn ôn' },
];

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';

export interface StudySetupProps {
  languageName: string;
  phoneticsLabel: string;
  audioAvailable: boolean;

  /** A session left unfinished, if there is one. */
  resume: { position: number; total: number; mode: StudyMode; onResume: () => void; onDiscard: () => void } | null;

  mode: StudyMode;
  onMode: (mode: StudyMode) => void;
  quizPossible: boolean;

  /** Every folder of this language, and those the search box lets through (folders with words first). */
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
  /** Words in the chosen folders before the scope is applied, and after it. */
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

  onStart: () => void;
}

function Disclosure({ id, open, onToggle, summary, action, children }: { id: string; open: boolean; onToggle: () => void; summary: ReactNode; action: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/50">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm ${ring}`}>
        <span className="flex min-w-0 flex-1 items-center gap-2">{summary}</span>
        <span className="flex min-w-0 shrink items-center gap-1.5">
          {action}
          <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div id={id} className="space-y-3 border-t border-[var(--border)] p-3">
          {children}
        </div>
      )}
    </div>
  );
}

function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold text-[var(--text-primary)]">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            aria-pressed={value === item.value}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${ring} ${
              value === item.value ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function StudySetup(p: StudySetupProps) {
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const filled = p.folders.filter((f) => f.wordCount > 0);
  const empty = p.folders.filter((f) => !f.wordCount);
  if (p.unassignedCount === 0) empty.push({ id: -1, name: 'Chưa phân loại' } as VocabularyFolder);
  const shownFilled = p.shownFolders.filter((f) => f.wordCount > 0);

  const picked = filled.filter((f) => p.selectedFolderIds.includes(f.id)).map((f) => ({ name: f.name, color: f.color, words: f.wordCount }));
  if (p.includeUnassigned && p.unassignedCount > 0) picked.push({ name: 'Chưa phân loại', color: '#94a3b8', words: p.unassignedCount });
  const pickedWords = picked.reduce((sum, f) => sum + f.words, 0);
  const pickedLabel = picked.length === 0 ? 'Chưa chọn thư mục' : picked.length === 1 ? picked[0].name : `${picked.length} thư mục`;

  // An option is offered only when it can change something in this session.
  const showScope = p.folderWordCount > 1 || p.scope !== 'all';
  const showCount = p.countOptions.length > 0;
  const showShuffle = p.deckSize > 1;
  const showReverse = p.mode !== 'listening';
  const switches = [
    ...(showReverse ? [{ title: `Hỏi bằng tiếng Việt`, checked: p.isReversed, set: p.onReversed }] : []),
    { title: p.phoneticsLabel, checked: p.showPhonetics, set: p.onPhonetics },
    ...(showShuffle ? [{ title: 'Xáo trộn', checked: p.isShuffled, set: p.onShuffled }] : []),
  ];

  const preview = [
    p.mode === 'quiz' ? QUIZ_TYPES.find((t) => t.value === p.quizType)?.label : null,
    p.mode === 'listening' && p.synonymTestMode !== 'none' ? 'Đồng nghĩa' : null,
    p.scope !== 'all' ? SCOPES.find((s) => s.value === p.scope)?.label : null,
    showCount ? `${p.deckSize} từ` : null,
    showReverse && p.isReversed ? 'Hỏi tiếng Việt' : null,
    showShuffle && p.isShuffled ? 'Xáo trộn' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const title = MODES.find((m) => m.key === p.mode)?.title;
  const blocked = p.readyCount === 0 || (p.mode === 'quiz' && !p.quizPossible);

  return (
    <div className="w-full space-y-3 animate-fade-in">
      {p.resume && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl bg-[var(--brand-light)] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[var(--brand-text)]">Bạn có phiên học chưa hoàn thành</p>
            <p className="text-sm text-[var(--text-secondary)]">
              Đang học câu {p.resume.position} / {p.resume.total} ({MODES.find((m) => m.key === p.resume?.mode)?.title})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={p.resume.onResume} className={`min-h-11 rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-[var(--text-inverse)] hover:brightness-95 ${ring}`}>
              Tiếp tục học
            </button>
            <button type="button" onClick={p.resume.onDiscard} className={`min-h-11 rounded-full px-4 text-sm font-semibold text-[var(--text-secondary)] hover:text-rose-600 ${ring}`}>
              Bỏ qua
            </button>
          </div>
        </div>
      )}

      <section aria-labelledby="study-mode" className="space-y-2">
        <h3 id="study-mode" className="text-sm font-bold text-[var(--text-secondary)]">Chọn chế độ học</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODES.map(({ key, Icon, title: name, desc }) => {
            const reason = key === 'listening' && !p.audioAvailable ? 'Ngôn ngữ này chưa hỗ trợ phát âm' : key === 'quiz' && !p.quizPossible ? 'Cần ít nhất 4 từ trong kho' : null;
            const active = p.mode === key;
            const ModeIcon = reason ? Lock : Icon;
            return (
              <button
                key={key}
                type="button"
                onClick={() => p.onMode(key)}
                disabled={reason !== null}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left ${ring} ${
                  reason
                    ? 'cursor-not-allowed border-dashed border-[var(--border)] bg-[var(--bg-subtle)]'
                    : active
                    ? 'border-[var(--brand)] bg-[var(--brand-light)]'
                    : 'border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--brand)]/50'
                }`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                  <ModeIcon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-bold ${reason ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>{name}</span>
                  <span className="block text-xs leading-snug text-[var(--text-secondary)]">{reason ?? desc}</span>
                </span>
                {active && !reason && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--brand-text)]" />}
              </button>
            );
          })}
        </div>
      </section>

      {!p.quizPossible && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-[var(--bg-subtle)] px-4 py-2 text-sm text-[var(--text-secondary)]">
          <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1">Thêm vài từ nữa để mở Trắc nghiệm.</p>
          <Link href="/vocabulary" className={`inline-flex min-h-11 items-center rounded-full px-3 font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${ring}`}>
            Thêm từ
          </Link>
        </div>
      )}

      <Disclosure
        id="study-folder-list"
        open={foldersOpen}
        onToggle={() => setFoldersOpen((v) => !v)}
        summary={
          <>
            <Folder aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            {picked.slice(0, 3).map((f) => (
              <span key={f.name} aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: f.color }} />
            ))}
            <span className="truncate font-semibold text-[var(--text-primary)]">{pickedLabel}</span>
            <span className="shrink-0 text-[var(--text-secondary)]">· {pickedWords} từ</span>
          </>
        }
        action={<span className="font-bold text-[var(--brand-text)]">Đổi thư mục</span>}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Đã chọn {picked.length}/{filled.length + (p.unassignedCount > 0 ? 1 : 0)} thư mục có từ
          </p>
          <div className="flex items-center text-sm">
            <button
              type="button"
              onClick={() => {
                p.onSelectFolders(p.folderQuery ? Array.from(new Set([...p.selectedFolderIds, ...p.shownFolders.map((f) => f.id)])) : p.folders.map((f) => f.id));
                p.onIncludeUnassigned(true);
              }}
              className={`min-h-11 rounded-full px-3 font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${ring}`}
            >
              Chọn tất cả
            </button>
            <button
              type="button"
              onClick={() => {
                p.onSelectFolders([]);
                p.onIncludeUnassigned(false);
              }}
              className={`min-h-11 rounded-full px-3 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${ring}`}
            >
              Bỏ chọn
            </button>
          </div>
        </div>

        {filled.length > 3 && (
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={p.folderQuery}
              onChange={(e) => p.onFolderQuery(e.target.value)}
              placeholder="Tìm thư mục..."
              aria-label="Tìm thư mục"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15"
            />
          </div>
        )}
        {p.folderQuery && shownFilled.length === 0 && (
          <p role="status" className="px-2 text-sm text-[var(--text-secondary)]">Không có thư mục nào khớp &quot;{p.folderQuery}&quot;.</p>
        )}

        <div className="max-h-56 space-y-1 overflow-y-auto">
          {shownFilled.map((f) => {
            const selected = p.selectedFolderIds.includes(f.id);
            return (
              <label key={f.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-card)]">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => p.onSelectFolders(selected ? p.selectedFolderIds.filter((id) => id !== f.id) : [...p.selectedFolderIds, f.id])}
                  className="h-4 w-4 shrink-0 accent-[var(--brand)]"
                />
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: f.color }} />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">{f.wordCount} từ</span>
              </label>
            );
          })}
          {p.unassignedCount > 0 && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-card)]">
              <input type="checkbox" checked={p.includeUnassigned} onChange={(e) => p.onIncludeUnassigned(e.target.checked)} className="h-4 w-4 shrink-0 accent-[var(--brand)]" />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400" />
              <span className="min-w-0 flex-1 truncate">Chưa phân loại</span>
              <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">{p.unassignedCount} từ</span>
            </label>
          )}
        </div>

        {empty.length > 0 && (
          <p className="px-3 text-xs text-[var(--text-secondary)]">
            {empty.length} thư mục chưa có từ ({empty.map((f) => f.name).join(', ')})
          </p>
        )}
      </Disclosure>

      <Disclosure
        id="study-options"
        open={optionsOpen}
        onToggle={() => setOptionsOpen((v) => !v)}
        summary={
          <>
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            <span className="whitespace-nowrap font-bold text-[var(--text-primary)]">Tuỳ chọn thêm</span>
          </>
        }
        action={<span className="truncate text-xs text-[var(--text-secondary)]">{preview}</span>}
      >
        {p.mode === 'quiz' && (
          <>
            <Choices label="Loại câu hỏi" value={p.quizType} options={QUIZ_TYPES} onChange={p.onQuizType} />
            {(p.quizType === 'synonym' || p.quizType === 'antonym') && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Từ không có {p.quizType === 'synonym' ? 'đồng nghĩa' : 'trái nghĩa'} sẽ tự động chuyển sang câu hỏi chọn nghĩa.
              </p>
            )}
          </>
        )}
        {p.mode === 'listening' && <Choices label="Kiểm tra từ đồng nghĩa" value={p.synonymTestMode} options={SYNONYM_MODES} onChange={p.onSynonymTestMode} />}

        {(showScope || showCount) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {showScope && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Phạm vi từ</p>
                <Select value={p.scope} onChange={(value) => p.onScope(value as StudyScope)} options={SCOPES} ariaLabel="Phạm vi từ" variant="filter" />
              </div>
            )}
            {showCount && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Số từ trong buổi</p>
                <Select
                  value={p.shownCount}
                  onChange={(value) => p.onCount(value as WordCountOption)}
                  options={[...p.countOptions.map((n) => ({ value: n, label: `${n} từ` })), { value: 'all', label: `Tất cả (${p.readyCount} từ)` }]}
                  ariaLabel="Số từ trong buổi"
                  variant="filter"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {switches.map(({ title: name, checked, set }) => (
            <button key={name} type="button" role="switch" aria-checked={checked} onClick={() => set(!checked)} className={`flex min-h-11 items-center gap-2.5 rounded-full text-sm font-semibold text-[var(--text-primary)] ${ring}`}>
              <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? 'bg-[var(--brand)]' : 'bg-[var(--border)]'}`}>
                <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`} />
              </span>
              {name}
            </button>
          ))}
        </div>
      </Disclosure>

      {p.wordsWithoutMeaning > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>{p.wordsWithoutMeaning} từ chưa có nghĩa tiếng Việt</strong> đã được loại khỏi buổi học. Bạn có thể bổ sung nghĩa trong danh sách từ vựng.
          </p>
        </div>
      )}

      <div className="flex flex-col items-center gap-3 border-t border-[var(--border)] pt-3 sm:flex-row sm:justify-between">
        <p className="text-sm text-[var(--text-secondary)]" aria-live="polite">
          {p.readyCount > 0 ? (
            <>
              <strong className="text-[var(--text-primary)]">{title}</strong> · {p.deckSize} từ
            </>
          ) : (
            <span className="font-medium text-rose-600 dark:text-rose-400">Chưa có từ nào phù hợp. Hãy chọn thêm thư mục hoặc đổi phạm vi.</span>
          )}
        </p>
        <button
          type="button"
          onClick={p.onStart}
          disabled={blocked}
          className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-8 text-sm font-bold text-[var(--text-inverse)] shadow-[0_8px_20px_-8px_var(--brand)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none sm:w-auto ${ring}`}
        >
          <Play aria-hidden="true" className="h-4 w-4 fill-current" />
          Bắt đầu buổi học
        </button>
      </div>
    </div>
  );
}
