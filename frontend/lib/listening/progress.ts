/** How far the learner got in a video lesson, for the cards of the library. */

export interface LessonProgress {
  state: 'new' | 'running' | 'done';
  /** Sentences answered. */
  done: number;
  total: number;
  percent: number;
}

/**
 * `running` is the number of answers in a run left unfinished (kept in this browser); `scored` is how many sentences the
 * account recorded when a run ended. A finished run leaves nothing running.
 */
export function lessonProgress(running: number, total: number, scored = 0): LessonProgress {
  const done = Math.max(0, Math.min(total, running > 0 ? running : scored));
  const state = done === 0 ? 'new' : running > 0 || done < total ? 'running' : 'done';
  return { state, done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
}

/** The lesson to carry on with: the one opened last if it is unfinished, otherwise the first unfinished one listed. */
export function toContinue<T extends { youtubeVideoId: string }>(lessons: T[], progressOf: (lesson: T) => LessonProgress, lastOpened: string | null): T | null {
  const unfinished = lessons.filter((lesson) => progressOf(lesson).state === 'running');
  return unfinished.find((lesson) => lesson.youtubeVideoId === lastOpened) ?? unfinished[0] ?? null;
}
