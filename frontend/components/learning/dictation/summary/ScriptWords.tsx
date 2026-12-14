"use client";

import { useState } from 'react';
import { scriptChunks, scriptLines } from '@/lib/dictation/script';
import { SentenceWords, useWordStudy } from '../SentenceWords';
import { quietButton } from '../PracticeParts';

/** The words and phrases of a whole script, one stretch at a time: a long recording is not explained all at once. */
export function ScriptWords({ original }: { original: string }) {
  const study = useWordStudy();
  const lines = scriptLines(original);
  const chunks = scriptChunks(lines);
  const [shown, setShown] = useState(1);
  if (chunks.length === 0) return null;

  return (
    <section aria-label="Từ vựng" className="min-w-0 space-y-3 border-t border-[var(--border)] pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pr-12 lg:pt-0">
      <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Từ vựng</h3>
      {chunks.slice(0, shown).map((chunk) => (
        <SentenceWords key={chunk} sentence={chunk} study={study} lines={lines} title="Từ và cụm từ trong đoạn · bấm để nghe" limit={8} />
      ))}
      {shown < chunks.length && (
        <button type="button" onClick={() => setShown((n) => n + 1)} className={quietButton}>
          Xem từ của phần tiếp theo
        </button>
      )}
    </section>
  );
}
