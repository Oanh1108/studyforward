"use client";

import React from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { Lesson } from '../types';
import { practiceMeaning, practiceText } from './lessonFlow';

interface ListenStepProps {
  lesson: Lesson;
  /** 1-based position of this step and its label, shown in the heading. */
  part: number;
  label: string;
  isPlaying: boolean;
  onPlay: (text: string) => void;
}

/** Introduces the lesson sentence (with its meaning and pronunciation) and its key terms. */
export function ListenStep({ lesson, part, label, isPlaying, onPlay }: ListenStepProps) {
  const sentence = practiceText(lesson);
  const meaning = practiceMeaning(lesson);
  const terms = lesson.content?.keyTerms ?? [];

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-300">Phần {part} · {label}</p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Làm quen với câu của bài học</h2>
      </div>

      <div className={`grid items-start gap-4 ${terms.length > 0 ? 'md:grid-cols-2' : ''}`}>
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--bg-subtle)] p-5">
          <p className="text-xl font-extrabold leading-snug text-[var(--text-primary)]">&ldquo;{sentence}&rdquo;</p>
          {meaning && <p className="mt-3 border-t border-[var(--border)] pt-3 text-base text-[var(--text-secondary)]">{meaning}</p>}
          <button
            type="button"
            onClick={() => onPlay(sentence)}
            aria-label={isPlaying ? 'Đang phát' : 'Nghe phát âm mẫu'}
            className={`mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
              isPlaying ? 'bg-amber-500' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            <Volume2 className={`h-5 w-5 ${isPlaying ? 'animate-pulse' : ''}`} />
            {isPlaying ? 'Đang phát...' : 'Nghe phát âm mẫu'}
          </button>
        </div>

        {terms.length > 0 && (
          <section>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-muted)]">
              <Lightbulb className="h-4 w-4" /> Từ khóa cần nhớ ({terms.length})
            </h3>
            <ul className="mt-2 space-y-2">
              {terms.map(({ term, ipa, meaning: termMeaning }) => (
                <li key={term} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] px-4 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <strong className="text-[var(--text-primary)]">{term}</strong>
                    {ipa && <span className="ml-2 text-xs text-[var(--text-muted)]">{ipa}</span>}
                    <span className="mt-0.5 block text-[var(--text-secondary)]">{termMeaning}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlay(term.replace(/[…]/g, ''))}
                    aria-label={`Nghe phát âm ${term}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-indigo-600 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
