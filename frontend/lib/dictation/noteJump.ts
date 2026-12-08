import { readSession, writeSession } from '../sessionState.ts';
import { SPLITS, splitSegments, type Split } from '../listening/split.ts';
import type { TranscriptSegment } from '../youtubeUtils.ts';
import type { PracticeSpec } from './practice.ts';
import { TOEIC_TESTS } from './toeic/index.ts';
import { progressKey, specForItem } from './toeic/practice.ts';

/** The sentence a note was written on, for the Notes page to send the learner back to. */
export type NoteJump = { type: 'video'; videoId: string; at: number } | { type: 'lesson'; lessonId: string };

const KEY = 'dictation:jump';

/** Null for a note that is not tied to a sentence, such as one written on the Notes page. */
export function jumpFor(note: { targetType?: string | null; targetId?: string | null; timestamp?: number | null }): NoteJump | null {
  const { targetType, targetId } = note;
  if (!targetId) return null;
  if (targetType === 'video' || targetType === 'dictation' || targetType === 'shadowing') {
    return /^[\w-]{11}$/.test(targetId) ? { type: 'video', videoId: targetId, at: note.timestamp ?? 0 } : null;
  }
  return targetType === 'lesson' && lessonSentence(targetId) ? { type: 'lesson', lessonId: targetId } : null;
}

export const requestJump = (jump: NoteJump) => writeSession(KEY, jump);
export const clearJump = () => writeSession(KEY, undefined);

export function pendingJump(): NoteJump | null {
  const raw = readSession(KEY) as NoteJump | undefined;
  if (raw?.type === 'video' && typeof raw.videoId === 'string' && typeof raw.at === 'number') return raw;
  return raw?.type === 'lesson' && typeof raw.lessonId === 'string' ? raw : null;
}

/** The TOEIC question holding this sentence ("test/item/sentence"), and where the sentence is in it. */
export function lessonSentence(lessonId: string): { spec: PracticeSpec; index: number } | null {
  const segmentId = lessonId.slice(lessonId.lastIndexOf('/') + 1);
  const group = lessonId.slice(0, lessonId.lastIndexOf('/'));
  for (const test of TOEIC_TESTS) {
    const item = test.items.find((i) => progressKey(test, i) === group);
    if (!item) continue;
    const spec = specForItem(test, item);
    const index = spec.segments.findIndex((s) => s.id === segmentId);
    return index < 0 ? null : { spec, index };
  }
  return null;
}

/** The second a note of each sentence is kept under: its start, pushed on when two short ones share it. */
export function noteSeconds(segments: { startTime: number }[]): number[] {
  return segments.reduce<number[]>((out, s) => [...out, Math.max(Math.floor(s.startTime), (out.at(-1) ?? -1) + 1)], []);
}

/**
 * Which sentence a video note was written on. The learner may have changed how the video is cut since, so the cut that
 * has a sentence at exactly that second wins; failing that, the sentence playing then in the preferred one.
 */
export function sentenceForNote(source: TranscriptSegment[], preferred: Split, at: number): { split: Split; segments: TranscriptSegment[]; index: number } {
  for (const split of [preferred, ...SPLITS.map((s) => s.id).filter((id) => id !== preferred)]) {
    const segments = splitSegments(source, split);
    const index = noteSeconds(segments).indexOf(at);
    if (index >= 0) return { split, segments, index };
  }
  const segments = splitSegments(source, preferred);
  const index = noteSeconds(segments).findLastIndex((second) => second <= at);
  return { split: preferred, segments, index: Math.max(0, index) };
}
