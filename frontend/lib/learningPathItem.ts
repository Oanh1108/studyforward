/** Where a step of a learning path is done: a link of its own, or the part of the site for its kind. */
export type PathItemTarget =
  | { url: string }
  | { tab: 'vocabulary' | 'dictation' | 'courses' | 'communication'; lessonId?: string };

/** The course lesson a path step wants opened is left here for the Courses page to pick up. */
export const OPEN_LESSON_KEY = 'sf:open-lesson';
const LESSON_ID = /^[\w-]{1,50}$/;

/** The level a lesson of the A2 / B2+ books belongs to, from its id (gt-a2-03, gt-b2-12). */
export function bookLessonLevel(id: string): 'A2' | 'B2' | null {
  const m = /^gt-(a2|b2)-\d{2}$/.exec(id);
  return m ? (m[1].toUpperCase() as 'A2' | 'B2') : null;
}

export function pathItemTarget(item: { type: string; referenceId?: string | null }): PathItemTarget {
  if (item.referenceId && /^https?:\/\//i.test(item.referenceId)) return { url: item.referenceId };
  if (item.type === 'lesson') {
    const id = item.referenceId ?? '';
    return LESSON_ID.test(id) ? { tab: 'courses', lessonId: id } : { tab: 'courses' };
  }
  if (item.type === 'vocab') return { tab: 'vocabulary' };
  if (item.type === 'communication') return { tab: 'communication' };
  return { tab: item.type === 'dictation' || item.type === 'shadowing' ? 'dictation' : 'courses' };
}

/** What the button that opens it should say. */
export function pathItemLabel(item: { type: string; referenceId?: string | null }): string {
  const target = pathItemTarget(item);
  if ('url' in target) return 'Mở bài học';
  if (target.tab === 'vocabulary') return 'Mở kho từ vựng';
  if (item.type === 'lesson' && 'lessonId' in target) return 'Học bài này';
  if (target.tab === 'courses') return 'Vào khóa học';
  if (target.tab === 'communication') return 'Luyện hội thoại AI';
  return item.type === 'shadowing' ? 'Luyện nói theo' : 'Luyện nghe chép';
}

/** Call before going to the target of a step: a lesson step makes the Courses page open that lesson. */
export function rememberPathTarget(target: PathItemTarget): void {
  if (typeof window === 'undefined' || !('lessonId' in target) || !target.lessonId) return;
  try {
    window.sessionStorage.setItem(OPEN_LESSON_KEY, target.lessonId);
  } catch {
    /* storage unavailable: the Courses page just opens on its list */
  }
}
