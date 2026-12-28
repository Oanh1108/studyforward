"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, ExternalLink, Loader2, RefreshCw, Turtle, Volume2 } from 'lucide-react';
import { folderNamed } from '@/lib/vocabulary/namedFolder';
import { myVocabApi } from '@/lib/myVocabApi';
import { pronunciationOf, sentenceWords, type Pronunciation } from '@/lib/dictation/words';
import { analyseSentence, type SentenceItem } from '@/lib/dictation/sentenceVocabulary';
import { translateToVietnamese } from '@/lib/dictation/translate';
import { speakText, stopSpeech } from '../speechHelper';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
const icon = `flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--brand-text)] disabled:opacity-50 ${focusRing}`;

/** A mouse click must not move the focus here, or Enter would press this button again instead of going on. */
export const keepFocus = (e: React.MouseEvent) => e.preventDefault();

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Says words aloud and remembers the one last picked. */
export function useWordStudy() {
  const [word, setWord] = useState<string | null>(null);
  // undefined while it is being looked up, null when no one knows it
  const [sound, setSound] = useState<Pronunciation | null | undefined>(undefined);
  const turn = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audio.current?.pause();
    stopSpeech();
  };
  useEffect(() => () => stop(), []);

  /** Plays a recording for a single word when the dictionary has one, otherwise the browser's voice. */
  const study = async (text: string, slow = false) => {
    const id = ++turn.current;
    stop();
    setWord(text);
    setSound(undefined);
    const found = text.includes(' ') ? null : await pronunciationOf(text);
    if (id !== turn.current) return; // another word was picked meanwhile
    setSound(found);
    const voice = () => void speakText(text, 'en-US', slow ? 0.55 : 0.95);
    if (!found?.audio) return voice();
    const player = new Audio(found.audio);
    player.playbackRate = slow ? 0.65 : 1;
    audio.current = player;
    player.play().catch(voice);
  };

  /** Stops the sound and forgets the picked word. */
  const clear = () => {
    stop();
    setWord(null);
  };

  return { word, sound, study, clear };
}

type Saving = { state: 'saving' | 'failed' } | { state: 'saved'; folderId: number; already: boolean };

/** Every word kept from dictation goes into this notebook folder. */
export const FOLDER = 'Nghe chép';

function Row({ text, ipa, meaning, phrase, active, tight, alreadyInVocab, saving, onPlay, onSave }: {
  text: string;
  ipa: string;
  meaning: string;
  phrase: boolean;
  active: boolean;
  /** A long list sits closer together. */
  tight?: boolean;
  alreadyInVocab?: boolean;
  saving?: Saving;
  onPlay: (slow?: boolean) => void;
  onSave: () => void;
}) {
  const saved = saving?.state === 'saved' ? saving : null;
  const isSaved = !!saved || !!alreadyInVocab;
  return (
    <li className={`rounded-xl transition-colors ${active ? 'bg-[var(--brand-light)]' : 'hover:bg-[var(--bg-subtle)]'}`}>
      <div className="flex items-center gap-1.5 pr-1">
        <button type="button" onMouseDown={keepFocus} onClick={() => onPlay()} className={`flex min-w-0 flex-1 items-start gap-2.5 rounded-xl px-2 text-left ${tight ? 'py-0.5 leading-5' : 'py-1.5'} ${focusRing}`}>
          <Volume2 className={`mt-1 h-4 w-4 shrink-0 ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <strong className="text-[15px] text-[var(--text-primary)]">{text}</strong>
              {ipa && <span className="text-sm text-[var(--text-secondary)]">{ipa}</span>}
              {phrase && <span className="rounded-md bg-[var(--bg-muted)] px-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">cụm từ</span>}
              {alreadyInVocab && !saved && (
                <span className="rounded-md bg-emerald-500/12 px-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Đã có
                </span>
              )}
            </span>
            {meaning && <span className="block text-sm text-[var(--text-secondary)]">{meaning}</span>}
          </span>
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onPlay(true)}
          aria-label={`Đọc chậm ${text}`}
          title="Đọc chậm"
          className={`${icon} bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-amber-500/15 hover:text-amber-600 dark:hover:text-amber-400`}
        >
          <Turtle className="h-4 w-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onSave}
          disabled={saving?.state === 'saving' || isSaved}
          aria-label={isSaved ? `Đã lưu ${text}` : `Lưu ${text} vào sổ từ`}
          title={isSaved ? 'Đã có trong sổ từ' : saving?.state === 'failed' ? 'Chưa lưu được, bấm để thử lại' : `Lưu vào thư mục ${FOLDER}`}
          className={`${icon} transition-colors ${
            isSaved
              ? 'bg-emerald-500/15 !text-emerald-600 dark:!text-emerald-400 !opacity-100'
              : saving?.state === 'failed'
                ? 'bg-rose-500/15 !text-rose-600'
                : 'bg-[var(--brand-light)]/75 text-[var(--brand-text)] hover:bg-[var(--brand)] hover:text-[var(--text-inverse)]'
          }`}
        >
          {saving?.state === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : isSaved ? <BookmarkCheck className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
        </button>
      </div>

      {saving?.state === 'failed' && <p role="alert" className="px-2 pb-1.5 pl-8 text-xs font-semibold text-rose-600">Chưa lưu được, bấm nút đánh dấu để thử lại.</p>}

      {saved && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 px-2 pb-1.5 pl-8 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {saved.already ? 'Đã có sẵn trong' : 'Đã lưu vào'} “{FOLDER}”
          {/* a new tab, so the lesson stays as it is */}
          <a href={`/vocabulary?folderId=${saved.folderId}`} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 rounded text-[var(--brand-text)] hover:underline ${focusRing}`}>
            Mở xem <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </p>
      )}
    </li>
  );
}

/** The words and phrases of a sentence with how they sound and what they mean there. */
export function SentenceWords({ sentence, translation, study, onCount, lines, title = 'Từ và cụm từ trong câu · bấm để nghe', limit }: {
  sentence: string;
  translation?: string | null;
  study: ReturnType<typeof useWordStudy>;
  onCount?: (count: number | null) => void;
  /** When `sentence` is a longer stretch: its lines, so a saved word keeps the one it came from as its example. */
  lines?: readonly string[];
  title?: string;
  /** Show this many at first and the rest on request. */
  limit?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  // undefined while the answer is on its way, null when there is none
  const [items, setItems] = useState<SentenceItem[] | null | undefined>(undefined);
  // without meanings, the single words and their transcriptions are still worth showing
  const [plain, setPlain] = useState<SentenceItem[]>([]);
  const [saves, setSaves] = useState<Record<string, Saving>>({});
  const [existingWords, setExistingWords] = useState<Set<string>>(() => new Set());
  const [savingAll, setSavingAll] = useState(false);

  useEffect(() => {
    let alive = true;
    myVocabApi
      .getMyWords({ language: 'en' })
      .then((words) => {
        if (!alive) return;
        setExistingWords(new Set(words.map((w) => w.word.trim().toLowerCase())));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const load = useCallback(() => {
    setItems(undefined);
    return analyseSentence(sentence).then(setItems, () => setItems(null));
  }, [sentence]);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (items !== null) return;
    let gone = false;
    const words = sentenceWords(sentence).map((text): SentenceItem => ({ text, kind: 'word', ipa: '', meaning: '' }));
    setPlain(words);
    for (const item of words) {
      void pronunciationOf(item.text).then((found) => {
        if (!gone && found?.ipa) setPlain((all) => all.map((w) => (w.text === item.text ? { ...w, ipa: found.ipa } : w)));
      });
    }
    return () => {
      gone = true;
    };
  }, [items, sentence]);

  const save = async (item: SentenceItem) => {
    const set = (value: Saving) => setSaves((all) => ({ ...all, [item.text]: value }));
    set({ state: 'saving' });
    try {
      const folderId = await folderNamed(FOLDER);
      const suggested = item.meaning ? undefined : await myVocabApi.suggestMeanings(item.text, 'en', sentence).then((r) => r.suggestions?.[0], () => undefined);
      const result = await myVocabApi.addMyWord({
        folderId,
        language: 'en',
        word: item.text,
        meaning: item.meaning || suggested?.meaning || (await translateToVietnamese(item.text)),
        ipa: item.ipa || suggested?.ipa,
        partOfSpeech: item.kind === 'phrase' ? 'khác' : suggested?.partOfSpeech,
        example: lines?.find((line) => line.toLowerCase().includes(item.text.toLowerCase())) ?? sentence,
        exampleTranslation: translation || undefined,
      });
      set({ state: 'saved', folderId, already: !!result.isDuplicate });
      setExistingWords((prev) => new Set(prev).add(item.text.trim().toLowerCase()));
    } catch {
      set({ state: 'failed' });
    }
  };

  const list = items ?? (items === null ? plain : []);
  const unsavedItems = list.filter(
    (item) => !existingWords.has(item.text.trim().toLowerCase()) && saves[item.text]?.state !== 'saved',
  );
  const saveAll = async () => {
    if (savingAll || unsavedItems.length === 0) return;
    setSavingAll(true);
    try {
      await Promise.all(unsavedItems.map((item) => save(item)));
    } finally {
      setSavingAll(false);
    }
  };
  // one more row is no longer than the button that would hide it
  const folded = limit !== undefined && !showAll && list.length > limit + 1;
  const count = items === undefined ? null : list.length;
  useEffect(() => onCount?.(count), [count, onCount]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[var(--text-muted)]">{title}</p>
        {list.length > 0 && (
          unsavedItems.length > 0 ? (
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => void saveAll()}
              disabled={savingAll}
              className={`inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand)] hover:text-[var(--text-inverse)] disabled:opacity-60 ${focusRing}`}
            >
              {savingAll ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <BookmarkPlus className="h-3 w-3" aria-hidden="true" />}
              {savingAll ? 'Đang lưu...' : `Lưu tất cả (${unsavedItems.length})`}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <BookmarkCheck className="h-3 w-3" aria-hidden="true" /> Đã lưu hết
            </span>
          )
        )}
      </div>
      {items === undefined && (
        <p role="status" className="flex items-center gap-2 py-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Đang giải nghĩa từ...
        </p>
      )}
      {items === null && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
          Chưa lấy được nghĩa.
          <button type="button" onMouseDown={keepFocus} onClick={() => void load()} className={`inline-flex items-center gap-1 rounded-full font-semibold text-[var(--brand-text)] hover:underline ${focusRing}`}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Thử lại
          </button>
        </p>
      )}
      <ul aria-label="Từ và cụm từ trong câu" className="space-y-0.5">
        {(folded ? list.slice(0, limit) : list).map((item) => (
          <Row
            key={item.text}
            text={item.text}
            ipa={item.ipa}
            meaning={item.meaning}
            phrase={item.kind === 'phrase'}
            active={!!study.word && same(study.word, item.text)}
            tight={limit !== undefined}
            alreadyInVocab={existingWords.has(item.text.trim().toLowerCase())}
            saving={saves[item.text]}
            onPlay={(slow) => void study.study(item.text, slow)}
            onSave={() => void save(item)}
          />
        ))}
      </ul>
      {folded && (
        <button type="button" onMouseDown={keepFocus} onClick={() => setShowAll(true)} className={`rounded-full px-2 py-1 text-sm font-semibold text-[var(--brand-text)] hover:underline ${focusRing}`}>
          Xem thêm {list.length - limit!} từ
        </button>
      )}
    </div>
  );
}
