/** The three questions a good summary answers, offered as one-tap starters above the answer box. */
export const SCAFFOLD = {
  vi: ['Ai nói với ai', 'Chuyện gì', 'Sẽ làm gì tiếp'],
  en: ['Who is talking to whom', 'What is it about', 'What happens next'],
} as const;

export type ScaffoldLanguage = keyof typeof SCAFFOLD;

const ALL_LABELS = [...SCAFFOLD.vi, ...SCAFFOLD.en];

/** Whether the draft already has this starter, so its chip can show as used. */
export const hasScaffold = (draft: string, label: string): boolean => draft.includes(`${label}:`);

/** Adds "label: " on a new line at the end, within the length limit; the learner then types the answer after it. */
export function addScaffold(draft: string, label: string, max: number): string {
  if (hasScaffold(draft, label)) return draft;
  const gap = draft.length === 0 || draft.endsWith('\n') ? '' : '\n';
  const next = `${draft}${gap}${label}: `;
  return next.length > max ? draft : next;
}

/** The draft without the starters, so the words they add never count towards the minimum length. */
export function withoutScaffold(draft: string): string {
  let out = draft;
  for (const label of ALL_LABELS) out = out.split(`${label}:`).join(' ');
  return out;
}
