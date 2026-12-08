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
  const total = parts.reduce((n, part) => n + part.length, 0);
  const length = piece.endTime - piece.startTime;
  let spoken = 0;
  return parts.map((text, i) => {
    const startTime = piece.startTime + (length * spoken) / total;
    spoken += text.length;
    const endTime = i === parts.length - 1 ? piece.endTime : Math.min(piece.endTime, piece.startTime + (length * spoken) / total + SLACK);
    return { ...piece, text, startTime, endTime };
  });
}

/** By sentence the captions are cut at full stops and joined up to the next one; by time whole lines are gathered. */
export function splitSegments(source: TranscriptSegment[], split: Split): TranscriptSegment[] {
  const lines = withoutOverlap(source);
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
  return out.map((s, i) => ({ ...s, id: `seg-${i}` }));
}

/** Each way of splitting keeps its own unfinished run: sentence 3 of one is not sentence 3 of another. */
export const runId = (videoId: string, split: Split) => (split === 'short' ? videoId : `${videoId}@v2-${split}`);
