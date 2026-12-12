/** Where a video lesson stops for the learner to write: after each caption chunk, each sentence, or roughly so many seconds. */

import type { TranscriptSegment } from '../youtubeUtils';

export const SPLITS = [
  { id: 'short', label: 'Đoạn ngắn' },
  { id: 'sentence', label: 'Hết câu' },
  { id: '10s', label: '≈10 giây' },
  { id: '20s', label: '≈20 giây' },
] as const;

export type Split = (typeof SPLITS)[number]['id'];

export const isSplit = (value: unknown): value is Split => SPLITS.some((s) => s.id === value);

const ENDS_SENTENCE = /[.!?…]["'”’)\]]*$/;
/** The space after a full stop, but not the one in "Mr. Smith". */
const BETWEEN_SENTENCES = /(?<=[.!?…]["'”’)\]]?)(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e)\.)\s+/i;
/** Automatic captions may have no punctuation at all: a "sentence" still has to stop somewhere. */
const LONGEST_SENTENCE = 30;
/** A stop inside a caption line is estimated, and cutting off the last word is worse than a breath of the next. */
const SLACK = 0.25;
/** Caption times lead the voice by up to a second, so a sentence keeps playing a little past its caption. */
const TAIL = 1;
/** Speech needs time per word: a short sentence squeezed into a few tenths of a second by the captions is still said in full. */
const SECONDS_PER_WORD = 0.4;
/** ">>" and "- " mark a speaker change; nobody says them, so they carry no time. */
const SPOKEN = (text: string) => text.replace(/^\s*(?:>>|-)\s*/, '').length || 1;

/**
 * A caption line stays on screen while the next one is already being spoken, so its end time is often seconds late.
 * Speech of a line is over when the next line starts.
 */
export function withoutOverlap(source: TranscriptSegment[]): TranscriptSegment[] {
  return source.map((piece, i) => {
    const next = source[i + 1];
    return next && next.startTime > piece.startTime && next.startTime < piece.endTime ? { ...piece, endTime: next.startTime } : piece;
  });
}

/** Cuts a line holding the end of one sentence and the start of another, sharing its time out by length of text. */
function atSentenceEnds(piece: TranscriptSegment): TranscriptSegment[] {
  const parts = piece.text.trim().split(BETWEEN_SENTENCES);
  if (parts.length < 2) return [piece];
  const total = parts.reduce((n, part) => n + SPOKEN(part), 0);
  const length = piece.endTime - piece.startTime;
  let spoken = 0;
  return parts.map((text, i) => {
    const startTime = piece.startTime + (length * spoken) / total;
    spoken += SPOKEN(text);
    const endTime = i === parts.length - 1 ? piece.endTime : Math.min(piece.endTime, piece.startTime + (length * spoken) / total + SLACK);
    return { ...piece, text, startTime, endTime };
  });
}

const words = (text: string) => text.replace(/^\s*(?:>>|-)\s*/, '').split(/\s+/).filter(Boolean).length;

const ABBREVIATION = /^(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e)\.$/i;

/** Every word of the video once, in the order spoken, or nothing when the captions carry no word times. */
function spokenWords(source: TranscriptSegment[]): [number, string][] {
  const seen = new Set<string>();
  const all: [number, string][] = [];
  for (const piece of source)
    for (const word of piece.words ?? []) {
      const key = word[0] + '|' + word[1];
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(word);
    }
  return all.sort((a, b) => a[0] - b[0]);
}

/** A word is said in about this long; the last word of a sentence is followed by a breath before the next. */
const wordLength = (text: string) => 0.2 + 0.05 * text.length;
const BREATH = 0.1;
const LEAD = 0.15;

/**
 * With the time of every word a sentence stops where its last word ends: no guessing from the captions, which
 * run ahead of the voice. Never later than the next word, so the next sentence is not heard.
 */
function sentencesFromWords(words: [number, string][]): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  let from = 0;
  const close = (last: number) => {
    const [startAt] = words[from];
    const [lastAt, lastText] = words[last];
    const next = words[last + 1];
    const spoken = lastAt + wordLength(lastText) + BREATH;
    out.push({
      id: `seg-${out.length}`,
      startTime: Math.max(0, startAt - LEAD),
      endTime: next ? Math.min(next[0], spoken) : spoken,
      text: words.slice(from, last + 1).map((w) => w[1]).join(' '),
    });
    from = last + 1;
  };
  words.forEach(([at, text], i) => {
    const ends = ENDS_SENTENCE.test(text) && !ABBREVIATION.test(text);
    if (ends || at - words[from][0] > LONGEST_SENTENCE) close(i);
  });
  if (from < words.length) close(words.length - 1);
  return out;
}

/** ">>" marks a change of speaker in captions: nobody says it, so it is not part of the sentence to learn. */
const withoutSpeakerMarks = (text: string) => text.replace(/>{2,}/g, ' ').replace(/\s+/g, ' ').trim() || text;

export function splitSegments(source: TranscriptSegment[], split: Split): TranscriptSegment[] {
  // after cutting, so the sentences keep their numbers and saved results stay on the right ones
  return cutSegments(source, split).map((s) => ({ ...s, text: withoutSpeakerMarks(s.text) }));
}

/** By sentence the captions are cut at full stops and joined up to the next one; by time whole lines are gathered. */
function cutSegments(source: TranscriptSegment[], split: Split): TranscriptSegment[] {
  if (split === 'sentence') {
    const words = spokenWords(source);
    if (words.length) return sentencesFromWords(words);
  }
  const lines = withoutOverlap(source).map((line) => ({ id: line.id, startTime: line.startTime, endTime: line.endTime, text: line.text }));
  if (split === 'short') return lines;
  const seconds = split === 'sentence' ? LONGEST_SENTENCE : Number.parseInt(split, 10);
  const pieces = split === 'sentence' ? lines.flatMap(atSentenceEnds) : lines;
  const out: TranscriptSegment[] = [];
  let open: TranscriptSegment | null = null;
  for (const piece of pieces) {
    if (open && piece.endTime - open.startTime > seconds) {
      out.push(open);
      open = null;
    }
    const joined: TranscriptSegment = open ? Object.assign({}, open, { endTime: piece.endTime, text: open.text + ' ' + piece.text }) : Object.assign({}, piece);
    open = joined;
    if (split === 'sentence' && ENDS_SENTENCE.test(joined.text.trim())) {
      out.push(joined);
      open = null;
    }
  }
  if (open) out.push(open);
  return out.map((s, i) => ({ ...s, endTime: split === "sentence" ? Math.max(s.endTime + TAIL, s.startTime + words(s.text) * SECONDS_PER_WORD + 0.5) : s.endTime, id: `seg-${i}` }));
}

/** Each way of splitting keeps its own unfinished run: sentence 3 of one is not sentence 3 of another. */
export const runId = (videoId: string, split: Split) => (split === 'short' ? videoId : `${videoId}@v2-${split}`);
