"use client";

import React, { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Loader2, Turtle, Volume2, X } from 'lucide-react';
import { folderNamed } from '@/lib/vocabulary/namedFolder';
import { myVocabApi, type MeaningSuggestion } from '@/lib/myVocabApi';
import { analyseSentence, type SentenceItem } from '@/lib/dictation/sentenceVocabulary';
import { translateToVietnamese } from '@/lib/dictation/translate';
import { FOLDER, keepFocus, type useWordStudy } from './SentenceWords';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';

type Saving = 'idle' | 'saving' | 'saved' | 'failed';

const lookups = new Map<string, Promise<MeaningSuggestion | null>>();

/** The AI lookup of a word in its sentence. It takes seconds, so an answer is kept and a failure is not. */
function suggestionFor(word: string, sentence: string): Promise<MeaningSuggestion | null> {
  const key = `${word.toLowerCase()}|${sentence}`;
  let pending = lookups.get(key);
  if (!pending) {
    pending = myVocabApi.suggestMeanings(word, 'en', sentence).then(
      (r) => {
        const found = r.suggestions?.[0] ?? null;
        if (!found) lookups.delete(key);
        return found;
      },
      () => {
        lookups.delete(key);
        return null;
      },
    );
    lookups.set(key, pending);
  }
  return pending;
}

/** What a clicked word means in its sentence: how it sounds, its meaning, phrases, synonyms, and a way to keep it. */
const WIDTH = 380;
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function WordPopover({ word, sentence, translation, study, anchor, onClose }: {
  word: string;
  /** Where the clicked word is, from the left edge of the card the popover hangs from. */
  anchor?: { x: number; width: number } | null;
  sentence: string;
  translation?: string | null;
  study: ReturnType<typeof useWordStudy>;
  onClose: () => void;
}) {
  // undefined while it is being looked up, null when nothing came back
  const [info, setInfo] = useState<MeaningSuggestion | null | undefined>(undefined);
  // the meaning the sentence analysis already holds: it is on screen at once, the slower lookup only adds to it
  const [quick, setQuick] = useState<SentenceItem | null>(null);
  const [phrases, setPhrases] = useState<{ text: string; meaning: string }[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<Saving>('idle');
  const [inVocab, setInVocab] = useState(false);

  useEffect(() => {
    let alive = true;
    setInfo(undefined);
    setQuick(null);
    setSaving('idle');
    suggestionFor(word, sentence).then((r) => alive && setInfo(r));
    analyseSentence(sentence)
      .then((items) => {
        if (!alive) return;
        const key = word.toLowerCase();
        setQuick(items.find((i) => i.kind === 'word' && i.text.toLowerCase() === key && i.meaning) ?? null);
        setPhrases(items.filter((i) => i.kind === 'phrase' && i.meaning && i.text.toLowerCase().split(/\s+/).includes(key)).map((i) => ({ text: i.text, meaning: i.meaning })));
      })
      .catch(() => {});
    myVocabApi
      .getMyWords({ language: 'en' })
      .then((words) => alive && setInVocab(words.some((w) => w.word.trim().toLowerCase() === word.toLowerCase())))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [word, sentence]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // a click anywhere else closes it; a click on another word of the sentence just switches to that word
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || box.current?.contains(t) || t.closest('[data-word-button]')) return;
      onClose();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);

  const width = Math.min(WIDTH, anchor?.width ?? WIDTH);
  const left = anchor ? Math.max(0, Math.min(anchor.x - width / 2, anchor.width - width)) : 0;
  const arrowX = anchor ? Math.max(20, Math.min(anchor.x - left, width - 20)) : 28;
  const showExample = !!info?.example && norm(info.example) !== norm(sentence);

  const ipa = (study.word === word && study.sound?.ipa) || info?.ipa || quick?.ipa || '';
  const meaning = info?.meaning || quick?.meaning || '';
  const saved = saving === 'saved' || inVocab;

  const save = async () => {
    if (saved || saving === 'saving') return;
    setSaving('saving');
    try {
      const folderId = await folderNamed(FOLDER);
      await myVocabApi.addMyWord({
        folderId,
        language: 'en',
        word,
        meaning: meaning || (await translateToVietnamese(word)),
        ipa: ipa || undefined,
        partOfSpeech: info?.partOfSpeech,
        example: sentence,
        exampleTranslation: translation || undefined,
      });
      setSaving('saved');
    } catch {
      setSaving('failed');
    }
  };

  const chips = (label: string, list?: string[]) =>
    list && list.length > 0 ? (
      <div>
        <p className="mb-1 text-xs font-bold text-[var(--text-muted)]">{label}</p>
        <div className="flex flex-wrap gap-1.5">
          {list.slice(0, 6).map((w) => (
            <button
              key={w}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => void study.study(w)}
              title="Bấm để nghe"
              className={`cursor-pointer rounded-full border border-[var(--border)] bg-white px-3 py-1 text-sm font-semibold dark:bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--brand)] ${focusRing}`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <div ref={box} role="dialog" aria-label={`Từ ${word}`} style={{ left, width }} className="absolute top-full z-20 mt-3 max-w-full rounded-2xl border border-[#E5C6CA] bg-white shadow-[var(--shadow-md)] dark:border-[var(--border)] dark:bg-[var(--bg-card)]">
      <span aria-hidden="true" style={{ left: arrowX }} className="absolute -top-[7px] h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-[#E5C6CA] bg-white dark:border-[var(--border)] dark:bg-[var(--bg-card)]" />
      <div className="max-h-[22rem] overflow-y-auto p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <strong lang="en" className="text-xl font-extrabold text-[var(--text-primary)]">{word}</strong>
            {info?.partOfSpeech && <span className="rounded-md bg-[var(--brand-light)] px-1.5 text-xs font-bold text-[var(--brand-text)]">{info.partOfSpeech}</span>}
          </p>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            {ipa ? <><span className="font-semibold">US</span> {ipa}</> : study.word === word && study.sound === undefined ? 'đang tra...' : 'chưa có phiên âm'}
          </p>
        </div>
        <button type="button" onMouseDown={keepFocus} onClick={onClose} aria-label="Đóng" className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 space-y-3">
        <div className="rounded-xl border border-[var(--border)] bg-white p-3.5 dark:bg-[var(--bg-subtle)]">
          <p className="text-xs font-bold text-[var(--brand-text)]">Nghĩa trong câu này</p>
          {meaning ? (
            <p className="mt-1.5 text-lg font-bold text-[var(--text-primary)]">{meaning}</p>
          ) : info === undefined ? (
            <p role="status" className="mt-2 flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang giải nghĩa...
            </p>
          ) : (
            <p className="mt-2 text-sm text-[var(--text-secondary)]">Chưa lấy được nghĩa của từ này.</p>
          )}
          {showExample && info && (
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              <span lang="en" className="italic">{info.example}</span>
              {info.exampleTranslation && <span className="block">{info.exampleTranslation}</span>}
            </p>
          )}
          {info === undefined && meaning && (
            <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Đang tải ví dụ, đồng nghĩa...
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onMouseDown={keepFocus} onClick={() => void study.study(word)} className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] ${focusRing}`}>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Nghe
            </button>
            <button type="button" onMouseDown={keepFocus} onClick={() => void study.study(word, true)} className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] ${focusRing}`}>
              <Turtle className="h-3.5 w-3.5" aria-hidden="true" /> Chậm
            </button>
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => void save()}
              disabled={saving === 'saving' || saved}
              className={`ml-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-colors disabled:cursor-default ${focusRing} ${
                saved ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-[var(--brand-light)] text-[var(--brand-text)] hover:bg-[var(--brand)] hover:text-[var(--text-inverse)]'
              }`}
            >
              {saving === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : saved ? <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />}
              {saved ? `Đã có trong “${FOLDER}”` : saving === 'failed' ? 'Chưa lưu được, thử lại' : 'Thêm vào sổ từ'}
            </button>
          </div>
        </div>

        {phrases.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-bold text-[var(--text-muted)]">Cụm từ trong câu</p>
            <ul className="space-y-0.5 text-sm">
              {phrases.map((p) => (
                <li key={p.text}>
                  <span lang="en" className="font-semibold text-[var(--text-primary)]">{p.text}</span>
                  <span className="text-[var(--text-secondary)]"> — {p.meaning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {chips('Đồng nghĩa', info?.synonyms)}
        {chips('Trái nghĩa', info?.antonyms)}
      </div>
      </div>
    </div>
  );
}
