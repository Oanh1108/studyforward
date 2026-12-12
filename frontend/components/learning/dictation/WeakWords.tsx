"use client";

import React from 'react';
import { compareWords } from '@/lib/speechAudio';
import { explainMistakes } from '@/lib/dictation/mistakes';

/** A sentence with what was left out or typed wrong marked, for the result screen. */
export function MarkedSentence({ target, typed }: { target: string; typed: string }) {
  // nothing typed (the answer was asked for): marking the whole sentence would say nothing
  if (!typed.trim()) return <>{target}</>;
  return (
    <>
      {explainMistakes(compareWords(target, typed)).words.map((word, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' '}
          {word.status === 'correct' ? (
            word.text
          ) : (
            <span
              data-mistake={word.status}
              className={`rounded px-0.5 font-semibold underline decoration-2 underline-offset-4 ${
                word.status === 'wrong'
                  ? 'text-rose-600 decoration-rose-400 dark:text-rose-300'
                  : 'bg-amber-100 text-amber-800 decoration-amber-500 dark:bg-amber-500/15 dark:text-amber-300'
              }`}
            >
              {word.text}
              <span className="sr-only">{word.status === 'wrong' ? ' (gõ sai)' : ' (chưa gõ)'}</span>
            </span>
          )}
        </React.Fragment>
      ))}
    </>
  );
}
