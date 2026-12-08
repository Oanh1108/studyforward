/**
 * Turns a marked sentence into something a learner can act on: which words were typed wrongly (and as what), and which
 * were simply not typed. The score is not touched; this only explains it.
 */

import type { WordComparison } from '../speechAudio';

export interface ExplainedWord {
  text: string;
  /** "missing": nothing the learner typed looks like an attempt at it. */
  status: 'correct' | 'wrong' | 'missing' | 'neutral';
}

export interface Mistake {
  typed: string;
  right: string;
  /** One word written as two. */
  split: boolean;
}

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** 1 for the same word, 0 for nothing in common. */
const likeness = (a: string, b: string) => (a && b ? 1 - distance(a, b) / Math.max(a.length, b.length) : 0);

/** Below this, calling one word an attempt at the other would be a guess. */
const CLOSE = 0.5;

/**
 * Pairs the wrong words of the sentence with the left-over words typed, both kept in order. Two typed words may stand
 * for one ("care fully").
 */
export function explainMistakes(result: WordComparison): { words: ExplainedWord[]; mistakes: Mistake[]; extra: string[] } {
  const wrong = result.words.map((w, index) => ({ ...w, index, key: plain(w.text) })).filter((w) => w.status === 'wrong');
  const typed = result.extra;
  const n = wrong.length;
  const m = typed.length;

  // best[i][j]: the most likeness reachable using wrong[i..] and typed[j..]
  const best = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const took = Array.from({ length: n + 1 }, () => new Array<0 | 1 | 2 | 'word' | 'typed'>(m + 1).fill(0));
  for (let i = n; i >= 0; i--) {
    for (let j = m; j >= 0; j--) {
      if (i === n && j === m) continue;
      let score = -1;
      let step: 0 | 1 | 2 | 'word' | 'typed' = 0;
      const consider = (value: number, how: 1 | 2 | 'word' | 'typed') => {
        if (value > score) {
          score = value;
          step = how;
        }
      };
      if (i < n && j < m) {
        const one = likeness(wrong[i].key, plain(typed[j]));
        if (one >= CLOSE) consider(one + best[i + 1][j + 1], 1);
      }
      if (i < n && j + 1 < m) {
        const two = likeness(wrong[i].key, plain(typed[j] + typed[j + 1]));
        // only when the two halves together are much closer than either alone
        if (two >= 0.8 && two > likeness(wrong[i].key, plain(typed[j])) && two > likeness(wrong[i].key, plain(typed[j + 1]))) consider(two * 2 + best[i + 1][j + 2], 2);
      }
      if (i < n) consider(best[i + 1][j], 'word');
      if (j < m) consider(best[i][j + 1], 'typed');
      best[i][j] = score;
      took[i][j] = step;
    }
  }

  const mistakes: Mistake[] = [];
  const extra: string[] = [];
  const attempted = new Set<number>();
  for (let i = 0, j = 0; i < n || j < m; ) {
    const step = took[i][j];
    if (step === 1 || step === 2) {
      attempted.add(wrong[i].index);
      mistakes.push({ typed: typed.slice(j, j + step).join(' '), right: wrong[i].text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), split: step === 2 });
      i++;
      j += step;
    } else if (step === 'word') i++;
    else {
      extra.push(typed[j]);
      j++;
    }
  }

  const words = result.words.map((w, index): ExplainedWord => ({ text: w.text, status: w.status === 'wrong' && !attempted.has(index) ? 'missing' : w.status }));
  return { words, mistakes, extra };
}
