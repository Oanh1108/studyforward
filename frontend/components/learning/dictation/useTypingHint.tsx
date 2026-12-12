'use client';

import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { missingWord, shapeOf } from '@/lib/dictation/typing';

/**
 * The hint for a learner who cannot hear a word: first its shape ("m _ _ _"), then the word itself. It is for the next
 * word not typed yet, and goes away once that word is in.
 */
export function useTypingHint(key: string | number, target: string, typed: string) {
  const [hint, setHint] = useState<{ key: string | number; word: string; full: boolean } | null>(null);
  const stuckOn = missingWord(target, typed);
  const shown = hint && hint.key === key && hint.word === stuckOn ? hint : null;
  return {
    /** Nothing left to hint at. */
    done: !stuckOn,
    /** The button says what the next press gives. */
    label: shown && !shown.full ? 'Xem từ này' : 'Gợi ý',
    ask: () => {
      if (stuckOn) setHint({ key, word: stuckOn, full: shown?.word === stuckOn });
    },
    line: shown ? (
      <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]" aria-live="polite">
        <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
        <span>Từ tiếp theo:</span>
        <span className="rounded-lg bg-amber-500/12 px-2 py-0.5 font-mono text-base font-extrabold tracking-wider text-[var(--text-primary)]">{shown.full ? shown.word : shapeOf(shown.word)}</span>
      </p>
    ) : null,
  };
}
