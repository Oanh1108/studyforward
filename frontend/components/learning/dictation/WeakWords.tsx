"use client";

import React from 'react';
import { compareWords } from '@/lib/speechAudio';
import { explainMistakes } from '@/lib/dictation/mistakes';

/** A sentence with what was left out or typed wrong marked as separated word chips, for the result screen. */
export function MarkedSentence({ target, typed }: { target: string; typed: string }) {
  // nothing typed (the answer was asked for): marking the whole sentence would say nothing
  if (!typed.trim()) return <span>{target}</span>;
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {explainMistakes(compareWords(target, typed)).words.map((word, i) => (
        <span
          key={i}
          data-mistake={word.status === 'correct' ? undefined : word.status}
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold ${
            word.status === 'correct'
              ? 'bg-[#E6F4EC] text-[#146C32]'
              : word.status === 'wrong'
                ? 'bg-rose-50 text-rose-700 line-through decoration-rose-500 decoration-2'
                : 'bg-[#FDF1D6] text-[#9A5B00]'
          }`}
        >
          {word.text}
          {word.status !== 'correct' && (
            <span className="sr-only">{word.status === 'wrong' ? ' (gõ sai)' : ' (chưa gõ)'}</span>
          )}
        </span>
      ))}
    </span>
  );
}
