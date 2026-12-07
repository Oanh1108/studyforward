import { checkDictation } from '../landing/dictationCheck.ts';

/**
 * Score a read-aloud attempt on the device when the AI cannot: share of the sentence's words that were heard.
 * Only meaningful for languages written with spaces between words (used for English).
 */
export function scoreReading(target: string, heard: string): { score: number; feedback: string } {
  const result = checkDictation(target, heard);
  const total = result.cells.length;
  const score = total ? Math.round((result.correct / total) * 100) : 0;

  const clean = (w: string) => w.replace(/[^\p{L}\p{N}'-]/gu, '');
  const missing = result.cells.filter((c) => c.status === 'missing').map((c) => clean(c.word));
  const wrong = result.cells.filter((c) => c.status === 'wrong').map((c) => `${clean(c.word)} (nghe thành "${c.typed}")`);

  const notes: string[] = [];
  if (wrong.length) notes.push(`Đọc chưa đúng: ${wrong.join(', ')}.`);
  if (missing.length) notes.push(`Chưa nghe thấy: ${missing.join(', ')}.`);
  if (result.extra.length) notes.push(`Thừa: ${result.extra.join(', ')}.`);
  return { score, feedback: notes.join('\n') || 'Máy nghe được đủ và đúng mọi từ.' };
}

/** The first part of a sentence, enough to get a stuck learner started without giving the answer away. */
export function opening(sentence: string): string {
  const words = sentence.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return sentence.slice(0, Math.ceil(sentence.length / 3)) + '…';
  return words.slice(0, Math.max(1, Math.min(4, Math.floor(words.length / 3)))).join(' ') + ' …';
}

/** Splits text on **bold** (or *bold*) so it can be shown without raw asterisks. */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^\*{1,2}([^*]+)\*{1,2}$/);
      return m ? { text: m[1], bold: true } : { text: part, bold: false };
    });
}

/** The newest attempt of every sentence, and their average score. `history` is newest first. */
export function summarize<T extends { promptId?: string; sentence: string; score: number }>(history: T[]) {
  const latest = new Map<string, T>();
  for (const h of history) {
    const key = h.promptId || h.sentence;
    if (!latest.has(key)) latest.set(key, h);
  }
  const items = [...latest.values()];
  const average = items.length ? Math.round(items.reduce((sum, h) => sum + h.score, 0) / items.length) : null;
  return { items, average };
}

export const scoreTone = (score: number) =>
  score >= 80
    ? { text: 'text-emerald-700 dark:text-emerald-400', soft: 'bg-emerald-50 dark:bg-emerald-950/40', ring: '#059669', label: 'Tốt' }
    : score >= 50
      ? { text: 'text-amber-700 dark:text-amber-400', soft: 'bg-amber-50 dark:bg-amber-950/40', ring: '#d97706', label: 'Khá' }
      : { text: 'text-rose-700 dark:text-rose-400', soft: 'bg-rose-50 dark:bg-rose-950/40', ring: '#e11d48', label: 'Cần luyện thêm' };

export const LANGUAGE_LABEL: Record<string, string> = { en: 'Anh', ko: 'Hàn', ja: 'Nhật', zh: 'Trung', th: 'Thái' };
