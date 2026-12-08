/** Where a step of a learning path is done: a link of its own, or the part of the site for its kind. */
export type PathItemTarget = { url: string } | { tab: 'vocabulary' | 'dictation' | 'courses' };

export function pathItemTarget(item: { type: string; referenceId?: string | null }): PathItemTarget {
  if (item.referenceId && /^https?:\/\//i.test(item.referenceId)) return { url: item.referenceId };
  if (item.type === 'vocab') return { tab: 'vocabulary' };
  return { tab: item.type === 'dictation' || item.type === 'shadowing' ? 'dictation' : 'courses' };
}

/** What the button that opens it should say. */
export function pathItemLabel(item: { type: string; referenceId?: string | null }): string {
  const target = pathItemTarget(item);
  if ('url' in target) return 'Mở bài học';
  if (target.tab === 'vocabulary') return 'Mở kho từ vựng';
  if (target.tab === 'courses') return 'Vào khóa học';
  return item.type === 'shadowing' ? 'Luyện nói theo' : 'Luyện nghe chép';
}
