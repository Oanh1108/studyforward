"use client";

import React, { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Loader2, Play, Volume2, X } from 'lucide-react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { bareWord } from '@/lib/dictation/words';
import { myVocabApi, type MeaningSuggestion } from '@/lib/myVocabApi';
import { folderNamed } from '@/lib/vocabulary/namedFolder';
import { errorMessage } from '@/lib/errors';
import { clock } from '@/lib/entertainment/watch';
import { useWordStudy } from '../dictation/SentenceWords';
import type { Player } from './WatchView';
import type { Translations } from './useTranslations';
import { FOLDER, focusRing, primary, quiet } from './ui';

/** One-tap dictionary: what the word means in this line, how it sounds, and a button to keep it. */
export function WordCard({ word, sentence, onClose }: { word: string; sentence: string; onClose: () => void }) {
  const study = useWordStudy();
  const [found, setFound] = useState<MeaningSuggestion | string | null>(null);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const said = useRef(false);
  useEffect(() => {
    if (!said.current) {
      said.current = true;
      void study.study(word);
    }
    let gone = false;
    const none = 'Chưa tra được nghĩa của từ này.';
    myVocabApi.suggestMeanings(word, 'en', sentence).then(
      (r) => !gone && setFound(r.suggestions?.[0] ?? none),
      (e) => !gone && setFound(errorMessage(e, none)),
    );
    return () => {
      gone = true;
    };
    // a new word makes a new card
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const info = found && typeof found !== 'string' ? found : null;
  const ipa = study.sound?.ipa || info?.ipa;
  const save = async () => {
    if (!info) return;
    setSaving('saving');
    try {
      await myVocabApi.addMyWord({ folderId: await folderNamed(FOLDER), language: 'en', word, meaning: info.meaning, ipa, partOfSpeech: info.partOfSpeech, example: sentence });
      setSaving('saved');
    } catch {
      setSaving('failed');
    }
  };

  return (
    <div role="dialog" aria-label={`Từ ${word}`} className="shrink-0 space-y-2 border-t border-[var(--border)] bg-[var(--bg-subtle)] p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p lang="en" className="text-xl font-black text-[var(--text-primary)]">{word}</p>
          <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
            {ipa && <span>{ipa}</span>}
            {info?.partOfSpeech && <span className="rounded-md bg-amber-500/15 px-1.5 text-[11px] font-bold">{info.partOfSpeech}</span>}
          </p>
        </div>
        <button type="button" onClick={() => void study.study(word)} aria-label={`Nghe ${word}`} className={`${quiet} !px-2.5`}><Volume2 className="h-4 w-4" aria-hidden /></button>
        <button type="button" onClick={onClose} aria-label="Đóng" className={`${quiet} !px-2.5`}><X className="h-4 w-4" aria-hidden /></button>
      </div>
      {found === null ? (
        <p role="status" className="flex items-center gap-2 text-sm text-[var(--text-muted)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang tra...</p>
      ) : info ? (
        <>
          <p className="text-base font-bold text-[var(--brand-text)]">{info.meaning}</p>
          <button type="button" onClick={() => void save()} disabled={saving === 'saving' || saving === 'saved'} className={`${primary} w-full`}>
            {saving === 'saved' ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <BookmarkPlus className="h-4 w-4" aria-hidden />}
            {saving === 'saved' ? `Đã lưu vào “${FOLDER}”` : saving === 'saving' ? 'Đang lưu...' : saving === 'failed' ? 'Chưa lưu được, thử lại' : 'Lưu vào sổ từ để ôn'}
          </button>
        </>
      ) : (
        <p className="text-sm text-[var(--text-secondary)]">{found as string}</p>
      )}
    </div>
  );
}

export function SubtitleTab({ lines, current, player, translations }: { lines: TranscriptSegment[]; current: number; player: Player; translations: Translations }) {
  const [picked, setPicked] = useState<{ word: string; line: number } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  // keeps the line being said in view, without moving the page; a word being read holds the list still
  useEffect(() => {
    const box = list.current;
    const row = box?.children[current] as HTMLElement | undefined;
    if (!box || !row || picked) return;
    box.scrollTo({ top: row.offsetTop - box.clientHeight / 3, behavior: 'smooth' });
  }, [current, picked]);

  return (
    <>
      {translations.error && (
        <p role="alert" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]">
          {translations.error}
          <button type="button" onClick={translations.retry} className={`${quiet} !min-h-8 !text-xs`}>Dịch lại</button>
        </p>
      )}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)]">
        <span>Bấm vào một từ để tra nghĩa và lưu lại</span>
        {lines.some((_, i) => translations.of(i) === undefined) && <span role="status">Đang dịch phụ đề...</span>}
      </div>
      <ol ref={list} aria-label="Phụ đề" className="relative min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {lines.map((line, i) => (
          <li key={line.id} aria-current={i === current ? 'true' : undefined} className={`flex gap-2 rounded-xl border p-2 ${i === current ? 'border-[var(--brand)] bg-[var(--brand-light)]' : 'border-transparent'}`}>
            <button type="button" onClick={() => player.seekLine(i)} aria-label={`Phát từ ${clock(line.startTime)}`} className={`group flex w-12 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-lg pt-0.5 text-xs font-bold tabular-nums text-[var(--text-muted)] hover:text-[var(--brand-text)] ${focusRing}`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-full border group-hover:border-[var(--brand)] ${i === current ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--brand-text)]'}`}>
                <Play className="h-4 w-4" aria-hidden />
              </span>
              {clock(line.startTime)}
            </button>
            <div className="min-w-0 flex-1">
              <p lang="en" className="text-[15px] font-bold leading-relaxed text-[var(--text-primary)]">
                {line.text.split(/\s+/).filter(Boolean).map((token, t) => (
                  <React.Fragment key={t}>
                    <button type="button" onClick={() => { const word = bareWord(token); if (word) { player.pause(); setPicked({ word, line: i }); } }} className={`cursor-pointer rounded px-0.5 text-left hover:bg-amber-500/25 ${focusRing} ${picked?.line === i && picked.word === bareWord(token) ? 'bg-amber-500/30' : ''}`}>
                      {token}
                    </button>{' '}
                  </React.Fragment>
                ))}
              </p>
              <p className="min-h-5 text-sm text-[var(--text-secondary)]">{translations.of(i) === undefined ? <span aria-hidden className="inline-block align-middle h-3 w-2/5 rounded-full bg-[var(--border)] animate-pulse motion-reduce:animate-none" /> : translations.of(i)}</p>
            </div>
          </li>
        ))}
      </ol>
      {picked && <WordCard key={`${picked.line}:${picked.word}`} word={picked.word} sentence={lines[picked.line].text} onClose={() => setPicked(null)} />}
    </>
  );
}
