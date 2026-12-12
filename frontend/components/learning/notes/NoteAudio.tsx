"use client";

import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Download, Headphones, Loader2, Volume2 } from 'lucide-react';
import { notesApi, type StudyNote } from '@/lib/notesApi';
import { noteAudio } from '@/lib/noteAudioApi';
import { collectWords } from '@/lib/listening/noteWords';
import { AUDIO_NOTE, MAX_FILE_WORDS, saveAudioSet } from '@/lib/listening/audioSet';
import { errorMessage } from '@/lib/errors';
import { primaryButton, quietButton } from '../dictation/PracticeParts';

export { AUDIO_NOTE, MAX_FILE_WORDS };

/** Keeps a word list under "Nghe lại" once (see saveAudioSet). Returns false when it was already there. */
export const keepAudioSet = (name: string, words: string[]) => saveAudioSet(notesApi, name, words);

/** Makes, plays and downloads the file of one word list. */
export function AudioFile({ words, name, onSave }: { words: string[]; name: string; onSave?: () => Promise<void> }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = words.join('|');
  const current = useRef(key);

  // a different list has a different file
  useEffect(() => {
    current.current = key;
    setUrl(null);
    setSaved(false);
    setError(null);
  }, [key]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  const make = async () => {
    const asked = key;
    setBusy(true);
    setError(null);
    try {
      const blob = await noteAudio(words);
      if (asked === current.current) setUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(errorMessage(err, 'Chưa tạo được file âm thanh.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      {url && <audio controls src={url} className="w-full" />}
      <div className="flex flex-wrap gap-2">
        {url ? (
          <a href={url} download={`${name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'tu-da-ghi-chu'}.wav`} className={`${primaryButton} !min-h-10`}>
            <Download className="h-4 w-4" aria-hidden="true" /> Tải về máy
          </a>
        ) : (
          <button type="button" onClick={make} disabled={busy || !words.length} className={`${primaryButton} !min-h-10`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'Đang tạo file...' : 'Tạo file nghe'}
          </button>
        )}
        {onSave && (
          <button
            type="button"
            disabled={saved || !words.length}
            onClick={() => onSave().then(() => setSaved(true), (err) => setError(errorMessage(err, 'Chưa lưu được.')))}
            className={`${quietButton} !min-h-10`}
          >
            {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : <BookmarkPlus className="h-4 w-4" aria-hidden="true" />}
            {saved ? 'Đã lưu vào Nghe lại' : 'Lưu vào Nghe lại'}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

/** The words noted so far (in one lesson, or all of them), with the file that reads them. */
export function NotedWords({ name, only, onSaved, compact }: { name: string; only?: (note: StudyNote) => boolean; onSaved?: () => void; /** Nothing at all while there is nothing to hear, on a screen where no note can be added. */ compact?: boolean }) {
  const [words, setWords] = useState<string[] | null>(null);
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const filter = useRef(only);

  useEffect(() => {
    let alive = true;
    notesApi.getMyNotes().then(
      (notes) => {
        if (!alive) return;
        const mine = notes.filter((n) => (n.targetType as string) !== AUDIO_NOTE && (filter.current ? filter.current(n) : true));
        setWords(collectWords(mine));
      },
      () => alive && setWords([]),
    );
    return () => {
      alive = false;
    };
  }, []);

  if (words === null) return null;
  const chosen = words.filter((w) => !off.has(w));

  if (compact && words.length === 0) return null;

  return (
    <section aria-label="Nghe lại từ đã ghi chú" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 text-left">
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
        <Headphones className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" /> Nghe lại từ đã ghi chú
        {words.length > 0 && <span className="font-semibold text-[var(--text-muted)]">{chosen.length}/{words.length} từ</span>}
      </h3>
      {words.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">Chưa có từ tiếng Anh nào trong ghi chú. Ở tab Ghi chú của mỗi câu, bấm vào từ cần nhớ.</p>
      ) : (
        <>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {words.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={!off.has(w)}
                title={off.has(w) ? 'Thêm lại vào file' : 'Bỏ khỏi file'}
                onClick={() => setOff((now) => { const next = new Set(now); if (next.has(w)) next.delete(w); else next.add(w); return next; })}
                className={`rounded-full border px-2.5 py-1 text-xs font-bold cursor-pointer ${off.has(w) ? 'border-[var(--border)] text-[var(--text-muted)] line-through' : 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]'}`}
              >
                {w}
              </button>
            ))}
          </div>
          <AudioFile
            words={chosen}
            name={name}
            onSave={async () => {
              if (await keepAudioSet(name, chosen)) onSaved?.();
            }}
          />
        </>
      )}
    </section>
  );
}
