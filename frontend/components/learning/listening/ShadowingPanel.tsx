"use client";

/**
 * Shadowing one sentence: record yourself, see which words were understood, compare by ear. The recording lives only
 * until the sentence changes.
 */

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bookmark, Loader2, Lock, Mic, Pencil, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { checkDictation } from '@/lib/landing/dictationCheck';
import { scoreReading, scoreTone } from '@/lib/speaking/practice';
import { Key, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { useSpeechCapture } from '../useSpeechCapture';
import { SentenceWords, useWordStudy } from '../dictation/SentenceWords';
import { SentenceNote, type NoteTarget } from '../dictation/SentenceNote';
import { bareWord } from '@/lib/dictation/words';

/** At least this share of the words understood counts as read well. */
export const PASS_SCORE = 80;

const CHIP = {
  ok: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  wrong: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  missing: 'border-dashed border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
};
const STATUS_NAME = { ok: 'nghe đúng', wrong: 'nghe khác', missing: 'chưa nghe rõ' };

const small = `inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--bg-subtle)] ${focusRing}`;

type Tab = 'read' | 'words' | 'note';

/**
 * Whether the focused control was reached with Tab rather than the mouse. The browser's own :focus-visible cannot say:
 * it turns on with the first key pressed. Kept outside the panel, which is made anew for every line.
 */
let tabbedTo = false;

interface Props {
  text: string;
  /** Where a note about this sentence is kept. */
  note: NoteTarget;
  /** Vietnamese meaning: undefined while loading, null when it could not be translated. */
  translation: string | null | undefined;
  /** What this sentence was marked before, if it was: 100 read well, 0 hard. */
  earlier: number | undefined;
  isLast: boolean;
  /** How long the video takes to say it, in seconds. */
  modelSeconds: number;
  onPlayModel: () => void;
  onStopModel: () => void;
  /** While true the video must stay silent, or the microphone records it instead of the learner. */
  onRecordingChange: (recording: boolean) => void;
  /** score is left out when the learner judged the reading themselves. */
  onMark: (passed: boolean, score?: number) => void;
  onNext: () => void;
  /**
   * The short layout beside a video: no inner tabs (the note opens next to the sentence), "hard" is a bookmark that
   * stays on the line, and Space and the arrow keys record and change line.
   */
  compact?: { hard: boolean; onToggleHard: () => void; onPrevious: () => void };
  /** Where the screen already has its own word list, the tab here is left out. */
  hideWords?: boolean;
}

export function ShadowingPanel({ text, note, translation, earlier, isLast, modelSeconds, onPlayModel, onStopModel, onRecordingChange, onMark, onNext, hideWords = false, compact }: Props) {
  const speech = useSpeechCapture('en', true);
  const { isRecording, isTranscribing, finalTranscript, error, recordingUrl } = speech;
  const audioRef = useRef<HTMLAudioElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [comparing, setComparing] = useState(false);
  const [tab, setTab] = useState<Tab>('read');
  // loaded the first time they are opened, so passing quickly through sentences asks for nothing
  const [opened, setOpened] = useState<Set<Tab>>(() => new Set(['read']));
  const [wordCount, setWordCount] = useState<number | null>(null);
  const [hasNote, setHasNote] = useState(false);
  // a word the learner is unsure how to say: clicked, it is read aloud with its transcription
  const study = useWordStudy();
  const [picked, setPicked] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const result = finalTranscript ? { ...scoreReading(text, finalTranscript), cells: checkDictation(text, finalTranscript).cells } : null;
  const busy = isRecording || isTranscribing;
  const failed = !busy && !result && (!!error || !speech.supported);

  const latest = useRef({ onMark, onRecordingChange, toggle: speech.toggle });
  useEffect(() => {
    latest.current = { onMark, onRecordingChange, toggle: speech.toggle };
  });

  const cancelCompare = () => {
    if (later.current) clearTimeout(later.current);
    later.current = null;
    setComparing(false);
  };
  useEffect(
    () => () => {
      if (later.current) clearTimeout(later.current);
      latest.current.onRecordingChange(false);
    },
    [],
  );

  useEffect(() => {
    latest.current.onRecordingChange(isRecording);
    if (!isRecording) return;
    // nobody takes this long over one sentence: a forgotten microphone is switched off
    const timer = setTimeout(() => latest.current.toggle(), Math.max(10, modelSeconds * 2 + 5) * 1000);
    return () => clearTimeout(timer);
  }, [isRecording, modelSeconds]);

  useEffect(() => {
    if (!finalTranscript) return;
    const { score } = scoreReading(text, finalTranscript);
    latest.current.onMark(score >= PASS_SCORE, score);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    nextRef.current?.focus(); // Enter then moves on
  }, [finalTranscript, text]);

  const openTab = (next: Tab) => {
    setTab(next);
    setOpened((all) => new Set(all).add(next));
  };

  const hear = (token: string, slow = false) => {
    const word = bareWord(token);
    if (!word || isRecording) return; // the microphone would record it
    cancelCompare();
    audioRef.current?.pause();
    onStopModel();
    setPicked(word);
    void study.study(word, slow);
  };

  const record = () => {
    openTab('read');
    cancelCompare();
    audioRef.current?.pause();
    if (!isRecording) onStopModel();
    speech.toggle();
  };

  const playMine = () => {
    cancelCompare();
    onStopModel();
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {});
  };

  const compare = () => {
    cancelCompare();
    audioRef.current?.pause();
    setComparing(true);
    onPlayModel();
    later.current = setTimeout(() => {
      later.current = null;
      setComparing(false);
      onStopModel();
      if (!audioRef.current) return;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }, modelSeconds * 1000 + 700);
  };

  const finish = (passed: boolean) => {
    onMark(passed);
    onNext();
  };

  const [noteOpen, setNoteOpen] = useState(false);
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (!compact || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const at = e.target as HTMLElement;
      // typing, and the row of tabs with its own arrows, keep their keys
      if (at.closest('input, textarea, select, [contenteditable="true"], [role="tab"], [role="dialog"]')) return;
      if (e.key === ' ') {
        // a button reached with the keyboard is pressed by Space as usual; "next" keeps Enter for that
        if (tabbedTo && at.matches('button, a') && at !== nextRef.current) return;
        e.preventDefault();
        if (speech.supported && !isTranscribing) record();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        compact.onPrevious();
      } else if (e.key === 'ArrowRight' && !isLast) {
        e.preventDefault();
        onNext();
      }
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (e.key === 'Tab') tabbedTo = true;
      else keys.current(e);
    };
    const pointed = () => { tabbedTo = false; };
    window.addEventListener('keydown', listen);
    window.addEventListener('pointerdown', pointed);
    return () => {
      window.removeEventListener('keydown', listen);
      window.removeEventListener('pointerdown', pointed);
    };
  }, []);

  return (
    <>
      {!compact && <div role="tablist" aria-label="Câu đang đọc" className="-mt-1 flex shrink-0 gap-4 border-b border-[var(--border)]">
        {([['read', 'Đọc theo'], ['words', 'Từ vựng'], ['note', 'Ghi chú']] as const).filter(([id]) => !(hideWords && id === 'words')).map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            disabled={isRecording && id !== 'read'}
            onClick={() => openTab(id)}
            className={`-mb-px inline-flex min-h-10 items-center gap-1.5 border-b-2 px-1 text-sm font-bold disabled:opacity-40 ${focusRing} ${tab === id ? 'border-[var(--brand)] text-[var(--brand-text)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
          >
            {name}
            {id === 'words' && wordCount !== null && <span className="rounded-full bg-[var(--brand-light)] px-1.5 text-xs tabular-nums text-[var(--brand-text)]">{wordCount}</span>}
            {id === 'note' && hasNote && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-label="đã có ghi chú" />}
          </button>
        ))}
      </div>}

      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div role={compact ? undefined : 'tabpanel'} aria-label={compact ? undefined : 'Đọc theo'} hidden={tab !== 'read'} className={tab === 'read' ? 'flex flex-1 flex-col gap-3' : undefined}>
        <div className={compact ? 'flex items-start gap-2' : undefined}>
        <div className="min-w-0 flex-1">
          {/* once scored, the coloured words below are the sentence */}
          {!result && (
            <p lang="en" className="flex flex-wrap gap-x-1.5 text-2xl font-extrabold leading-snug tracking-tight text-[var(--text-primary)]">
              {text.split(/\s+/).filter(Boolean).map((token, i) => (
                <button key={i} type="button" onClick={() => hear(token)} disabled={isRecording} title="Bấm để nghe từ này" className={`cursor-pointer rounded px-0.5 hover:bg-[var(--brand-light)] disabled:cursor-default disabled:hover:bg-transparent ${focusRing} ${picked === bareWord(token) ? 'bg-[var(--brand-light)]' : ''}`}>
                  {token}
                </button>
              ))}
            </p>
          )}
          {translation !== null && <p className="mt-1 min-h-5 text-sm text-[var(--text-secondary)]">{translation ?? ''}</p>}
          {!result && !isRecording && !picked && <p className="mt-1 text-xs text-[var(--text-muted)]">Chưa biết đọc từ nào? Bấm vào từ đó để nghe.</p>}
        </div>
          {compact && (
            <button type="button" onClick={() => setNoteOpen((open) => !open)} disabled={isRecording} aria-expanded={noteOpen} aria-label="Ghi chú" title="Ghi chú" className={`${small} shrink-0 disabled:opacity-40`}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {hasNote && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-label="đã có ghi chú" />}
            </button>
          )}
        </div>
        {compact && noteOpen && (
          <SentenceNote target={note} sentence={text} translation={translation} missedWords={result?.cells.filter((c) => c.status !== 'ok').map((c) => bareWord(c.word))} onHasNote={setHasNote} />
        )}

        {picked && !isRecording && (
          <div aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--brand-light)] px-3 py-2">
            <strong lang="en" className="text-base text-[var(--text-primary)]">{picked}</strong>
            <span lang="en" className="text-sm text-[var(--text-secondary)]">{study.word !== picked || study.sound === undefined ? 'đang tra...' : study.sound?.ipa || 'chưa có phiên âm'}</span>
            <span className="ml-auto flex gap-2">
              <button type="button" onClick={() => hear(picked)} className={`${small} !min-h-8 bg-[var(--bg-card)]`}>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Nghe
              </button>
              <button type="button" onClick={() => hear(picked, true)} className={`${small} !min-h-8 bg-[var(--bg-card)]`}>Chậm</button>
            </span>
          </div>
        )}

        {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm font-semibold text-rose-700 dark:text-rose-300">{error}</p>}

        {result ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full"
                style={{ background: `conic-gradient(${scoreTone(result.score).ring} ${result.score}%, var(--bg-muted) 0)` }}
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--bg-card)] text-sm font-extrabold tabular-nums text-[var(--text-primary)]">{result.score}%</span>
              </span>
              <p role="status" className={`text-lg font-extrabold ${scoreTone(result.score).text}`}>
                {result.score >= PASS_SCORE ? 'Đọc tốt' : 'Cần đọc lại'}
              </p>
              <p className="ml-auto flex flex-wrap gap-x-3 text-xs text-[var(--text-muted)]" aria-hidden="true">
                <span className="text-emerald-600 dark:text-emerald-400">● Nghe đúng</span>
                <span className="text-rose-600 dark:text-rose-400">● Nghe khác</span>
                <span>● Chưa rõ</span>
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] p-3">
              <ul lang="en" className="flex flex-wrap gap-1.5">
                {result.cells.map((cell, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => hear(cell.word)} className={`cursor-pointer rounded-lg border px-2.5 py-1 text-base font-bold hover:brightness-95 ${focusRing} ${CHIP[cell.status]}`} title={cell.typed ? `nghe thành "${cell.typed}". Bấm để nghe` : 'Bấm để nghe'} aria-label={`${cell.word}: ${STATUS_NAME[cell.status]}`}>
                      {cell.word}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Máy nghe được: <span lang="en" className="font-bold text-[var(--text-primary)]">{finalTranscript}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={compare} disabled={!recordingUrl || comparing} className={small}>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> {comparing ? 'Đang phát mẫu...' : 'Nghe mẫu rồi nghe bạn'}
              </button>
              <button type="button" onClick={playMine} disabled={!recordingUrl} className={small}>
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Nghe giọng bạn
              </button>
              <button type="button" onClick={record} className={small}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Đọc lại
              </button>
            </div>
          </div>
        ) : (
          <div className={`flex flex-col items-center justify-center gap-3 text-center ${compact ? 'rounded-2xl bg-[var(--bg-subtle)] px-3 py-5' : 'flex-1 py-2'}`}>
            {isTranscribing ? (
              <p role="status" className="flex flex-col items-center gap-3 text-sm font-semibold text-[var(--text-secondary)]">
                <Loader2 className="h-10 w-10 animate-spin text-[var(--brand)]" aria-hidden="true" />
                {speech.modelStatus === 'loading' ? `Đang tải bộ nhận diện (chỉ lần đầu) ${Math.round(speech.modelProgress)}%` : 'Đang nhận diện giọng đọc...'}
              </p>
            ) : (
              <>
                <div className="relative flex items-center justify-center">
                  {isRecording && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 animate-ping rounded-full bg-rose-500/30"
                    />
                  )}
                  <button
                    type="button"
                    onClick={record}
                    disabled={!speech.supported}
                    aria-label={isRecording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
                    className={`relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-full text-white ring-8 transition-all duration-200 hover:scale-105 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 ${focusRing} ${
                      isRecording ? 'bg-rose-600 ring-rose-500/20' : 'bg-[var(--brand)] ring-[var(--brand)]/10 hover:brightness-105'
                    }`}
                  >
                    {isRecording ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-8 w-8" />}
                  </button>
                </div>
                {isRecording && (
                  // moves with the voice, so a silent microphone is noticed at once
                  <span aria-hidden="true" className="flex h-8 items-center gap-1">
                    {[0.35, 0.6, 0.85, 1, 0.75, 1, 0.85, 0.6, 0.35].map((weight, i) => (
                      <span key={i} className="w-1 rounded-full bg-[var(--brand)] transition-[height] duration-100" style={{ height: `${4 + speech.level * weight * 28}px` }} />
                    ))}
                  </span>
                )}
                <p className="text-sm font-bold text-[var(--text-primary)]">{isRecording ? 'Đang nghe bạn đọc, bấm để dừng' : speech.supported ? 'Bấm rồi đọc to câu trên' : 'Trình duyệt này không ghi âm được'}</p>
                {!isRecording && earlier !== undefined && <p className="text-xs font-semibold text-[var(--text-secondary)]">Lần trước: {earlier >= 100 ? 'đọc tốt' : 'còn khó'}</p>}
                <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Bản ghi không được lưu lại
                </p>
              </>
            )}
          </div>
        )}
        {recordingUrl && <audio ref={audioRef} src={recordingUrl} />}
      </div>

      {opened.has('words') && (
        <div role="tabpanel" aria-label="Từ vựng" hidden={tab !== 'words'} className="pt-2">
          <SentenceWords sentence={text} translation={translation} study={study} onCount={setWordCount} />
        </div>
      )}
      {opened.has('note') && (
        <div role="tabpanel" aria-label="Ghi chú" hidden={tab !== 'note'} className="pt-3">
          <SentenceNote target={note} sentence={text} translation={translation} missedWords={result?.cells.filter((c) => c.status !== 'ok').map((c) => bareWord(c.word))} onHasNote={setHasNote} />
        </div>
      )}
      </div>

      {compact && (
        <p className="hidden shrink-0 items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] lg:[@media(hover:hover)]:flex">
          <Key>Space</Key> ghi âm <span aria-hidden="true">·</span> <Key>←</Key> <Key>→</Key> đổi câu
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border)] pt-3">
        {compact ? (
          <button type="button" onClick={compact.onToggleHard} aria-pressed={compact.hard} className={`${quietButton} ${compact.hard ? '!border-amber-500/60 !text-amber-800 dark:!text-amber-300' : ''}`}>
            <Bookmark className={`h-4 w-4 ${compact.hard ? 'fill-current' : ''}`} aria-hidden="true" /> {compact.hard ? 'Đã đánh dấu' : 'Đánh dấu khó'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => finish(false)}
            disabled={busy}
            className={`${quietButton} ${
              earlier !== undefined && earlier < 100
                ? '!border-amber-400 !bg-amber-50/80 !text-amber-800'
                : ''
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${earlier !== undefined && earlier < 100 ? 'fill-current text-amber-600' : ''}`}
              aria-hidden="true"
            />
            <span>Câu này khó</span>
          </button>
        )}
        {result && !(compact && isLast) ? (
          <button ref={nextRef} type="button" onClick={onNext} className={primaryButton}>
            {compact ? 'Câu tiếp' : isLast ? 'Xem kết quả' : 'Câu tiếp theo'} <Key onBrand>Enter</Key>
          </button>
        ) : failed ? (
          // without a working microphone the learner judges for themselves
          <button type="button" onClick={() => finish(true)} className={primaryButton}>Tự chấm: đọc ổn</button>
        ) : (
          !isLast && (
            <button type="button" onClick={onNext} disabled={busy} className={quietButton}>
              {compact ? <>Câu tiếp <ArrowRight className="h-4 w-4" aria-hidden="true" /></> : 'Bỏ qua'}
            </button>
          )
        )}
      </div>
    </>
  );
}
