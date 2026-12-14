"use client";

import { useEffect, useState } from 'react';
import { speakingApi, type SentenceGuideData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';

// kept for the visit, so closing the hint or trying again does not ask a second time
const loaded = new Map<string, SentenceGuideData>();

/** The pattern of a sentence and the words to put in it. */
export function SentenceGuide({ promptId, lang }: { promptId: string; lang: string }) {
  const [guide, setGuide] = useState<SentenceGuideData | undefined>(() => loaded.get(promptId));
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (loaded.has(promptId)) return;
    let current = true;
    speakingApi.getGuide(promptId).then(
      (data) => {
        loaded.set(promptId, data);
        if (current) setGuide(data);
      },
      (err) => {
        if (current) setError(errorMessage(err, 'Không tải được cấu trúc câu.'));
      },
    );
    return () => {
      current = false;
    };
  }, [promptId, attempt]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-[var(--text-secondary)]">
        {error}{' '}
        <button type="button" onClick={() => { setError(null); setAttempt((n) => n + 1); }} className="cursor-pointer font-bold text-indigo-700 underline dark:text-indigo-300">
          Thử lại
        </button>
      </p>
    );
  }
  if (!guide) return <p role="status" className="text-sm text-[var(--text-muted)]">Đang soạn cấu trúc câu...</p>;

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Cấu trúc câu</p>
      <p lang={lang} className="text-lg font-extrabold leading-loose text-[var(--text-primary)]">
        {guide.pattern.split(/(\[[^\]]+\])/).filter(Boolean).map((part, i) =>
          part.startsWith('[') ? (
            <span key={i} lang="vi" className="mx-0.5 rounded-lg border border-dashed border-indigo-500 bg-indigo-500/10 px-2 py-0.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">{part.slice(1, -1)}</span>
          ) : (
            <span key={i}>{part}</span>
          ),
        )}
      </p>
      {guide.explanation && <p className="text-sm text-[var(--text-secondary)]">{guide.explanation}</p>}
      {guide.vocabulary.length > 0 && (
        <ul aria-label="Từ nên dùng" className="flex flex-wrap gap-2">
          {guide.vocabulary.map((v) => (
            <li key={v.word} className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1 text-sm">
              <strong lang={lang} className="text-[var(--text-primary)]">{v.word}</strong> <span className="text-[var(--text-secondary)]">{v.meaning}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
