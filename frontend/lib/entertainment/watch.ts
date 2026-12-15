/** The logic of the watch-and-learn screen: the line being spoken, gap filling, the quiz and the daily-goal lock. */
import type { TranscriptSegment } from '../youtubeUtils.ts';
import { bareWord, sentenceWords } from '../dictation/words.ts';

/** The line being spoken at `time`: the last one already started, or -1 before the first. */
export function lineAt(lines: TranscriptSegment[], time: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].startTime <= time + 0.05) {
      found = mid;
      low = mid + 1;
    } else high = mid - 1;
  }
  return found;
}

export interface GapPart {
  text: string;
  /** The word to type, when this piece is a gap; punctuation around it stays in before/after. */
  answer?: string;
  before?: string;
  after?: string;
}

/**
 * Hides one word, or two in a long line. The longest words are chosen (they carry the meaning), and the same line
 * always gives the same gaps.
 */
export function makeGaps(line: string): GapPart[] {
  const tokens = line.split(/\s+/).filter(Boolean);
  const worth = sentenceWords(line)
    .filter((w) => /^\p{L}[\p{L}']*$/u.test(w))
    .sort((a, b) => b.length - a.length)
    .slice(0, tokens.length >= 9 ? 2 : 1)
    .map((w) => w.toLowerCase());
  const left = new Set(worth);
  return tokens.map((token) => {
    const word = bareWord(token);
    if (!word || !left.delete(word.toLowerCase())) return { text: token };
    const at = token.replace(/’/g, "'").indexOf(word);
    return { text: token, answer: word, before: token.slice(0, at), after: token.slice(at + word.length) };
  });
}

/** Capitals and the kind of apostrophe do not count. */
export const sameWord = (typed: string, answer: string) => typed.trim().replace(/’/g, "'").toLowerCase() === answer.toLowerCase();

/** The answer cut in three, the middle being where what was typed differs from it ("What" for "What's": the "'s"). */
export function diffAnswer(typed: string, answer: string): [string, string, string] {
  const a = typed.trim().replace(/’/g, "'").toLowerCase();
  const b = answer.toLowerCase();
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [answer.slice(0, start), answer.slice(start, answer.length - end), answer.slice(answer.length - end)];
}

/** Whether these words are said in the line, whole: "go" is not in "going". */
export function hasWords(line: string, form: string): boolean {
  const plain = (text: string) => ` ${text.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim()} `;
  return !!form.trim() && plain(line).includes(plain(form));
}

export interface QuizWord {
  word: string;
  definition: string;
  pos?: string;
}

export interface Question {
  word: string;
  options: string[];
  correct: number;
}

/**
 * "Which definition is this word?" with three wrong answers from the same video, taken from words of the same part of
 * speech first, so the shape of an answer does not give it away. Needs at least four words.
 */
export function makeQuiz(words: QuizWord[], random: () => number = Math.random, length = 10): Question[] {
  if (new Set(words.map((w) => w.definition)).size < 4) return [];
  const shuffle = <T>(list: T[]): T[] => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return shuffle(words)
    .slice(0, length)
    .map((item) => {
      const alike = shuffle(words.filter((w) => item.pos && w.pos === item.pos)).map((w) => w.definition);
      const rest = shuffle(words).map((w) => w.definition);
      const wrong = [...new Set([...alike, ...rest])].filter((d) => d !== item.definition).slice(0, 3);
      const options = shuffle([item.definition, ...wrong]);
      return { word: item.word, options, correct: options.indexOf(item.definition) };
    });
}

/**
 * The script in pieces the word service can take, cut between lines and about equal, so the last one is not a few
 * words that yield nothing. Past `most` pieces the rest is left out.
 */
export function transcriptBlocks(lines: string[], max = 12000, most = 6): string[] {
  const total = lines.reduce((n, line) => n + line.length + 1, 0);
  const aim = total / Math.max(1, Math.ceil(total / max));
  const blocks: string[] = [];
  let block = '';
  for (const line of lines.map((l) => l.slice(0, max))) {
    if (block && (block.length + line.length + 1 > max || block.length >= aim)) {
      blocks.push(block);
      block = '';
    }
    block = block ? `${block} ${line}` : line;
  }
  if (block) blocks.push(block);
  return blocks.slice(0, most);
}

/** One list from the pieces' lists, taking turns so every part of the video is in it, each word once. */
export function mergeWords<T extends { word: string }>(lists: T[][], most = 60): T[] {
  const out = new Map<string, T>();
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest && out.size < most; i++)
    for (const list of lists) {
      const item = list[i];
      if (item && out.size < most && !out.has(item.word.toLowerCase())) out.set(item.word.toLowerCase(), item);
    }
  return [...out.values()];
}

/** The corner opens once today's study goal is reached; with no goal set there is nothing to reach. */
export const goalReached = (todayMinutes: number, goalMinutes: number) => goalMinutes <= 0 || todayMinutes >= goalMinutes;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Capitalised words a song may rightly have in the middle of a line. */
const KEEP_CAPITAL = /^(?:I|I['’]\w+|God|Lord|Mama|Mum|Mom|Dad)$/;

/**
 * A lyric caption often holds two written lines, and joining them leaves "a love For me". Only for the songs we picked,
 * whose lyrics have next to no names: anywhere else this would spoil them.
 */
export function songCasing(text: string): string {
  return text.replace(/(?<=[\p{Ll}\p{Lu},] )\p{Lu}[\p{Ll}'’]*(?![\p{L}])/gu, (word) => (KEEP_CAPITAL.test(word) ? word : word.toLowerCase()));
}
