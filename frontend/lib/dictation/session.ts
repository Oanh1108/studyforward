/** Rules of a practice session that do not need the screen: which items are finished, and where to resume. */

import type { PracticeSpec, SegmentOutcome } from './practice.ts';

/**
 * The items (a question, a conversation) that the latest answer finished. Saving each as soon as its last sentence is
 * checked keeps the work of someone who leaves a long session half way. Sentences the learner only marked themselves
 * do not count: otherwise pressing a button would pass an item.
 */
export function groupsCompletedBy(spec: PracticeSpec, before: SegmentOutcome[], after: SegmentOutcome[]): { id: string; score: number }[] {
  const measured = (outcomes: SegmentOutcome[]) => outcomes.filter((o) => !o.selfRated);
  const had = new Set(measured(before).map((o) => o.segmentId));
  const scores = new Map(measured(after).map((o) => [o.segmentId, o.score]));
  return (spec.groups ?? []).flatMap((group) => {
    const done = group.segmentIds.every((id) => scores.has(id));
    if (!done || group.segmentIds.every((id) => had.has(id))) return [];
    return [{ id: group.id, score: Math.round(group.segmentIds.reduce((n, id) => n + scores.get(id)!, 0) / group.segmentIds.length) }];
  });
}

/** A session left unfinished, offered again from the list of tests. */
export interface ResumablePractice {
  owner: string;
  spec: PracticeSpec;
  state: { queueIds: string[]; index: number; input: string; outcomes: SegmentOutcome[]; finished: boolean };
}

const RESUME_KEY = 'dictation:resume:v1';

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function saveResume(storage: Storage, value: ResumablePractice): void {
  try {
    storage.setItem(RESUME_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked or full: the session just cannot be resumed later.
  }
}

export function clearResume(storage: Storage): void {
  try {
    storage.removeItem(RESUME_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** The unfinished session of this account, if there is a usable one. */
export function loadResume(storage: Storage, owner: string): ResumablePractice | null {
  try {
    const v = JSON.parse(storage.getItem(RESUME_KEY) ?? 'null') as ResumablePractice | null;
    if (!v || v.owner !== owner || !Array.isArray(v.spec?.segments) || !Array.isArray(v.state?.queueIds)) return null;
    return v.state.finished || v.state.queueIds.length === 0 ? null : v;
  } catch {
    return null;
  }
}
