/** The logic behind "listen and summarize": which stretch is being summarized, and what was scored on it before. */

export interface TimedLine {
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

/** One stretch to listen to and summarize. */
export interface Clip {
  start: number;
  end: number;
  lines: TimedLine[];
}

const clipOf = (lines: TimedLine[]): Clip => ({ start: lines[0].start, end: lines[lines.length - 1].end, lines });

/**
 * Cuts captions into stretches of about `seconds`, breaking after a finished sentence when one is near.
 * A short tail joins the stretch before it.
 */
export function chunkLines(lines: TimedLine[], seconds = 120): Clip[] {
  const clips: TimedLine[][] = [];
  let current: TimedLine[] = [];
  for (const line of lines) {
    current.push(line);
    const length = line.end - current[0].start;
    // wait for the end of a sentence, but not for ever: automatic captions may have no punctuation
    if (length >= seconds && (/[.!?…]["'”’)]?$/.test(line.text.trim()) || length >= seconds * 1.5)) {
      clips.push(current);
      current = [];
    }
  }
  if (current.length) {
    const tail = current[current.length - 1].end - current[0].start;
    if (clips.length && tail < seconds / 3) clips[clips.length - 1].push(...current);
    else clips.push(current);
  }
  return clips.map(clipOf);
}

/** A TOEIC conversation or talk as a clip; null when its sentences have no place in the recording. */
export function itemClip(segments: { text: string; speaker?: string; clip?: { start: number; end: number } }[]): Clip | null {
  const lines = segments.flatMap((s) => (s.clip ? [{ start: s.clip.start, end: s.clip.end, text: s.text, speaker: s.speaker }] : []));
  return lines.length && lines.length === segments.length ? clipOf(lines) : null;
}

/** The text the AI compares a summary with. */
export const clipText = (clip: Clip) => clip.lines.map((l) => (l.speaker ? `${l.speaker}: ${l.text}` : l.text)).join('\n');

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Best score per lesson, kept on this device and per account. */
export type Scores = Record<string, number>;

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const scoresKey = (owner: string) => `summary:scores:${owner}`;

export function loadScores(storage: Storage, owner: string): Scores {
  try {
    const raw: unknown = JSON.parse(storage.getItem(scoresKey(owner)) ?? '{}');
    if (typeof raw !== 'object' || raw === null) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 100)) as Scores;
  } catch {
    return {};
  }
}

export function keepBest(storage: Storage, owner: string, lesson: string, score: number): Scores {
  const scores = loadScores(storage, owner);
  scores[lesson] = Math.max(score, scores[lesson] ?? 0);
  try {
    storage.setItem(scoresKey(owner), JSON.stringify(scores));
  } catch {
    // storage blocked or full: the badge is just not remembered
  }
  return scores;
}
