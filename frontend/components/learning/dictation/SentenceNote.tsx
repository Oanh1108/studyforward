"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Headphones, Loader2, Plus } from 'lucide-react';
import { notesApi } from '@/lib/notesApi';
import { sentenceWords } from '@/lib/dictation/words';
import { collectWords } from '@/lib/listening/noteWords';
import { AudioFile, keepAudioSet } from '../notes/NoteAudio';
import { MAX_FILE_WORDS } from '@/lib/listening/audioSet';
import { NOTES_TAB_KEY } from '@/lib/notesTab';

/** Where a note belongs: one sentence of one lesson. It shows up on the Notes page too. */
export interface NoteTarget {
  type: 'video' | 'lesson';
  id: string;
  name: string;
  /** For a video, the second the sentence starts at; a lesson sentence has its own id and uses 0. */
  at: number;
}

type State = 'loading' | 'unloaded' | 'ready' | 'saving' | 'saved' | 'failed';

/** The note of one sentence, saved when the learner leaves the box or the sentence. */
export function SentenceNote({
  target,
  sentence,
  translation,
  missedWords = [],
  onHasNote,
  placeholder = 'Chỗ mình nghe nhầm, quy tắc nối âm, từ cần nhớ...',
  label = 'Ghi chú cho câu này',
}: {
  target: NoteTarget;
  sentence?: string;
  translation?: string | null;
  missedWords?: string[];
  onHasNote?: (has: boolean) => void;
  /** The hint in the empty box, and what a screen reader calls it. */
  placeholder?: string;
  label?: string;
}) {
  const [text, setText] = useState('');
  const [state, setState] = useState<State>('loading');
  const [attempt, setAttempt] = useState(0);
  // what is on the server, and the latest of what was typed, for saving after the component has gone
  const saved = useRef<{ id: number | null; content: string }>({ id: null, content: '' });
  const latest = useRef('');
  const queue = useRef(Promise.resolve());
  const alive = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const missedSet = useMemo(() => new Set(missedWords.map((w) => w.toLowerCase())), [missedWords]);
  const quickWords = useMemo(() => (sentence ? sentenceWords(sentence) : []), [sentence]);
  // the English words written so far, read aloud by the file below
  // each word once, and no more than one file can read
  const allNoted = useMemo(() => collectWords([{ content: text }], Infinity), [text]);
  const noted = useMemo(() => allNoted.slice(0, MAX_FILE_WORDS), [allNoted]);

  const appendSnippet = (snippet: string) => {
    const cur = latest.current;
    const sep = cur.length === 0 || cur.endsWith('\n') || cur.endsWith(' ') ? '' : '\n';
    const next = `${cur}${sep}${snippet}: `;
    setText(next);
    latest.current = next;
    setState('ready');
    textareaRef.current?.focus();
  };

  /** One save after another, so leaving twice quickly cannot create the note twice. */
  const save = () => {
    queue.current = queue.current.then(async () => {
      const content = latest.current.trim();
      const { id } = saved.current;
      if (content === saved.current.content.trim()) return;
      if (alive.current) setState('saving');
      try {
        if (!content && id !== null) {
          await notesApi.deleteNote(id);
          saved.current = { id: null, content: '' };
        } else {
          const note = id !== null ? await notesApi.updateNote(id, content) : await notesApi.createNote({ content, targetType: target.type, targetId: target.id, targetName: target.name, timestamp: target.at });
          saved.current = { id: note.id, content: note.content };
        }
        if (!alive.current) return;
        setState('saved');
        onHasNote?.(!!content);
      } catch {
        if (alive.current) setState('failed');
      }
    });
    return queue.current;
  };

  // one sentence per mounted note; the box stays locked until what is already saved has arrived
  useEffect(() => {
    let current = true;
    alive.current = true;
    notesApi.getMyNotes().then(
      (notes) => {
        if (!current) return;
        const note = notes.find((n) => n.targetType === target.type && n.targetId === target.id && n.timestamp === target.at);
        saved.current = { id: note?.id ?? null, content: note?.content ?? '' };
        latest.current = saved.current.content;
        setText(saved.current.content);
        setState('ready');
        onHasNote?.(!!note);
      },
      () => current && setState('unloaded'),
    );
    return () => {
      current = false;
      alive.current = false;
      void save();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <div className="space-y-2.5">
      {sentence && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/70 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Câu đang học</p>
              <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)] leading-snug">{sentence}</p>
              {translation && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{translation}</p>}
            </div>
            <button
              type="button"
              disabled={state === 'loading' || state === 'unloaded'}
              onClick={() => appendSnippet(sentence)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--text-inverse)] disabled:opacity-50 cursor-pointer"
              title="Chèn cả câu vào ghi chú"
            >
              <Plus className="h-3 w-3" aria-hidden="true" /> Chèn câu
            </button>
          </div>

          {quickWords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border)]/70">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] mr-0.5">Chèn nhanh từ:</span>
              {quickWords.map((w) => {
                const isMissed = missedSet.has(w.toLowerCase());
                return (
                  <button
                    key={w}
                    type="button"
                    disabled={state === 'loading' || state === 'unloaded'}
                    onClick={() => appendSnippet(w)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                      isMissed
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
                        : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)]'
                    }`}
                    title={isMissed ? 'Từ nghe sai/thiếu — bấm để chèn vào ghi chú' : 'Bấm để chèn vào ghi chú'}
                  >
                    <Plus className="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
                    {w}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <textarea
        ref={textareaRef}
        aria-label={label}
        value={text}
        disabled={state === 'loading' || state === 'unloaded'}
        onChange={(e) => {
          setText(e.target.value);
          latest.current = e.target.value;
          setState('ready');
        }}
        onBlur={() => void save()}
        // Enter starts a new line here; it must not move on to the next sentence, nor Ctrl replay the video
        onKeyDown={(e) => e.stopPropagation()}
        onKeyUp={(e) => e.stopPropagation()}
        rows={7}
        maxLength={10000}
        placeholder={placeholder}
        className="min-h-[170px] w-full resize-none rounded-2xl border border-transparent bg-[var(--bg-subtle)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
      />
      {state !== 'ready' && (
        <p role="status" className="flex min-h-5 items-center gap-1.5 text-xs text-[var(--text-muted)]">
          {state === 'loading' || state === 'saving' ? (
            <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {state === 'saving' ? 'Đang lưu...' : 'Đang tải...'}</>
          ) : state === 'saved' ? (
            <><Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> Đã lưu, xem lại được ở trang Ghi chú.</>
          ) : state === 'unloaded' ? (
            <>
              <span className="font-semibold text-rose-600">Chưa tải được ghi chú.</span>
              <button
                type="button"
                onClick={() => {
                  setState('loading');
                  setAttempt((n) => n + 1);
                }}
                className="font-bold text-[var(--brand)] underline"
              >
                Thử lại
              </button>
            </>
          ) : state === 'failed' ? (
            <span className="font-semibold text-rose-600">Chưa lưu được. Kiểm tra mạng rồi bấm vào ô và bấm ra ngoài để thử lại.</span>
          ) : null}
        </p>
      )}

      {noted.length > 0 && (
        <section aria-label="Nghe lại từ đã ghi" className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
              <Headphones className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" /> Nghe lại từ đã ghi
              <span className="font-semibold text-[var(--text-muted)]">{noted.length} từ</span>
            </h4>
            <Link
              href="/notes"
              onClick={() => {
                try {
                  window.sessionStorage.setItem(NOTES_TAB_KEY, 'audio');
                } catch {
                  /* the Notes page then opens on the written notes */
                }
              }}
              className="text-xs font-bold text-[var(--brand)] underline"
            >
              Xem các bộ đã lưu
            </Link>
          </div>
          <p className="text-xs text-[var(--text-muted)]">Mỗi dòng dạng &quot;từ: nghĩa&quot; được đọc hai lần. Tạo file để nghe lại hoặc tải về máy.
            {allNoted.length > noted.length && <span className="font-semibold text-amber-700 dark:text-amber-300"> Một file đọc tối đa {MAX_FILE_WORDS} từ, nên {allNoted.length - noted.length} từ cuối chưa được đọc.</span>}
          </p>
          <AudioFile
            words={noted}
            name={target.name}
            onSave={async () => {
              await keepAudioSet(target.name, noted);
            }}
          />
        </section>
      )}
    </div>
  );
}
