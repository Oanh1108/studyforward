import { canonicalWords } from '../dictation/text.ts';

export type CellStatus = 'ok' | 'wrong' | 'missing';

export interface Cell {
  /** The word as written in the sentence. */
  word: string;
  status: CellStatus;
  /** What the learner typed in its place, when the status is "wrong". */
  typed?: string;
}

export interface CheckResult {
  cells: Cell[];
  /** Words the learner typed that are not in the sentence. */
  extra: string[];
  correct: number;
}

/** Edit distance between two words (typos are usually one or two characters off). */
export function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** Cost of reading typed word b where the sentence has word a: a near-miss spelling is cheaper than a different word. */
function subCost(a: string, b: string): number {
  if (a === b) return 0;
  return levenshtein(a, b) <= Math.max(1, Math.floor(a.length / 3)) ? 0.5 : 1;
}

/**
 * Word-level alignment between a sentence and what was typed. Case, punctuation and apostrophes do not matter.
 * A misspelled word is matched to the word it was meant to be, so one typo is not reported as a missing word
 * plus an extra one.
 */
export function checkDictation(target: string, typedText: string): CheckResult {
  const display = target.split(/\s+/).filter(Boolean);
  const t = display.map((w) => canonicalWords(w)[0] ?? '');
  const u = canonicalWords(typedText);
  const n = t.length;
  const m = u.length;

  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + subCost(t[i - 1], u[j - 1]));
    }
  }

  const cells: Cell[] = new Array(n);
  const extra: string[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + subCost(t[i - 1], u[j - 1])) {
      const same = t[i - 1] === u[j - 1];
      cells[i - 1] = { word: display[i - 1], status: same ? 'ok' : 'wrong', typed: same ? undefined : u[j - 1] };
      i--;
      j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      cells[i - 1] = { word: display[i - 1], status: 'missing' };
      i--;
    } else {
      extra.unshift(u[j - 1]);
      j--;
    }
  }
  return { cells, extra, correct: cells.filter((c) => c.status === 'ok').length };
}
