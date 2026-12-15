/**
 * The scores and "hard" marks of a video's lines, kept in this browser for each account. Lines are remembered by their
 * words, not their number, so a different cut of the captions cannot move a mark onto another line.
 */

export interface QuizResult {
  /** The last finished attempt. */
  right: number;
  total: number;
  /** The best share of right answers so far, 0-100. */
  best: number;
}

export interface Marks {
  /** By line number: the score, or null where the learner marked it themselves. */
  reads: Record<number, number | null>;
  hard: Record<number, boolean>;
  /** Gap filling, by line number: whether the first try was right. */
  fill: Record<number, boolean>;
  quiz: QuizResult | null;
}

export const quizDone = (before: QuizResult | null, right: number, total: number): QuizResult => ({
  right,
  total,
  best: Math.max(before?.best ?? 0, Math.round((100 * right) / total)),
});

export interface StoredMarks {
  reads: Record<string, number | null>;
  hard: string[];
  fill: Record<string, boolean>;
  quiz: QuizResult | null;
}

export const marksKey = (owner: string, videoId: string) => `sf-video-speak-v1:${owner}:${videoId}`;

/** A line said twice (a chorus) is told apart by which time round it is. */
function lineKeys(lines: { text: string }[]): string[] {
  const seen = new Map<string, number>();
  return lines.map(({ text }) => {
    const times = (seen.get(text) ?? 0) + 1;
    seen.set(text, times);
    return `${times}:${text}`;
  });
}

/** Marks saved for lines that are not in this cut are carried along, so cutting differently loses nothing. */
export function toStored(lines: { text: string }[], marks: Marks, before: unknown = null): StoredMarks {
  const keys = lineKeys(lines);
  const old = readStored(before);
  const here = new Set(keys);
  const elsewhere = <T>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([key]) => !here.has(key)));
  return {
    reads: {
      ...elsewhere(old.reads),
      ...Object.fromEntries(keys.flatMap((key, i) => (marks.reads[i] === undefined ? [] : [[key, marks.reads[i]]]))),
    },
    hard: [...old.hard.filter((key) => !here.has(key)), ...keys.filter((_, i) => marks.hard[i])],
    fill: {
      ...elsewhere(old.fill),
      ...Object.fromEntries(keys.flatMap((key, i) => (marks.fill[i] === undefined ? [] : [[key, marks.fill[i]]]))),
    },
    quiz: marks.quiz ?? old.quiz,
  };
}

function readQuiz(raw: unknown): QuizResult | null {
  const { right, total, best } = (raw ?? {}) as Partial<QuizResult>;
  return typeof right === 'number' && typeof total === 'number' && typeof best === 'number' ? { right, total, best } : null;
}

/** Whatever was kept, as a whole set of marks: an older or damaged copy gets the parts it lacks. */
export function readStored(raw: unknown): StoredMarks {
  const value = (raw ?? {}) as { reads?: unknown; hard?: unknown; fill?: unknown; quiz?: unknown };
  const reads = value.reads && typeof value.reads === 'object' ? Object.entries(value.reads) : [];
  const fill = value.fill && typeof value.fill === 'object' ? Object.entries(value.fill) : [];
  return {
    reads: Object.fromEntries(reads.filter((e): e is [string, number | null] => e[1] === null || typeof e[1] === 'number')),
    hard: Array.isArray(value.hard) ? value.hard.filter((key): key is string => typeof key === 'string') : [],
    fill: Object.fromEntries(fill.filter((e): e is [string, boolean] => typeof e[1] === 'boolean')),
    quiz: readQuiz(value.quiz),
  };
}

export function fromStored(lines: { text: string }[], raw: unknown): Marks {
  const stored = readStored(raw);
  const hard = new Set(stored.hard);
  const marks: Marks = { reads: {}, hard: {}, fill: {}, quiz: stored.quiz };
  lineKeys(lines).forEach((key, i) => {
    if (Object.hasOwn(stored.reads, key)) marks.reads[i] = stored.reads[key];
    if (hard.has(key)) marks.hard[i] = true;
    if (Object.hasOwn(stored.fill, key)) marks.fill[i] = stored.fill[key];
  });
  return marks;
}

/** Both sets together, for marks made here while the server could not be reached; this browser's score wins. */
export function joinStored(server: unknown, local: unknown): StoredMarks {
  const a = readStored(server);
  const b = readStored(local);
  const quiz = b.quiz ?? a.quiz;
  return {
    reads: { ...a.reads, ...b.reads },
    hard: [...new Set([...a.hard, ...b.hard])],
    // a line's first try is the one that counts, and the server heard of its own first
    fill: { ...b.fill, ...a.fill },
    quiz: quiz && { ...quiz, best: Math.max(a.quiz?.best ?? 0, b.quiz?.best ?? 0) },
  };
}

/** `base` with what was changed on this screen since it opened laid over it. */
export function withChanges(base: Marks, opened: Marks, now: Marks): Marks {
  const changed = <T>(was: Record<number, T>, is: Record<number, T>) =>
    Object.fromEntries(Object.entries(is).filter(([line, value]) => was[Number(line)] !== value)) as Record<number, T>;
  const quiz = now.quiz !== opened.quiz && now.quiz ? { ...now.quiz, best: Math.max(now.quiz.best, base.quiz?.best ?? 0) } : base.quiz;
  return {
    reads: { ...base.reads, ...changed(opened.reads, now.reads) },
    hard: { ...base.hard, ...changed(opened.hard, now.hard) },
    fill: { ...changed(opened.fill, now.fill), ...base.fill },
    quiz,
  };
}
