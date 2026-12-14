/** Pure rules of the speaking feature: what can be chosen, and how untrusted input is cleaned. */

export const TOPICS = [
  'Giới thiệu bản thân', 'Sinh hoạt', 'Gia đình', 'Công việc', 'Học tập',
  'Mua sắm', 'Nhà hàng', 'Du lịch', 'Giao thông', 'Sức khỏe', 'Sở thích', 'Công nghệ',
  'Phỏng vấn xin việc', 'Thời tiết & Môi trường', 'Thể thao & Giải trí',
  'Tài chính cá nhân', 'Cảm xúc & Giao tiếp', 'Văn hóa & Lễ hội',
] as const;
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const MODES = ['read', 'translate'] as const;
export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English', ko: 'Korean', ja: 'Japanese', zh: 'Chinese', th: 'Thai',
};
export const MAX_SESSION_SENTENCES = 20;

// Early seed data used topics and levels the setup screen never offered, so those sentences could not be reached.
const LEGACY_TOPICS: Record<string, string> = {
  'Công việc hằng ngày': 'Công việc',
  'Đàm phán & Thảo luận': 'Công việc',
  'Chào hỏi đối tác': 'Công việc',
  'Phỏng vấn': 'Công việc',
  'Chào hỏi công sở': 'Công việc',
  'Chào hỏi thương mại': 'Công việc',
  'Giao tiếp hàng ngày': 'Sinh hoạt',
  'Chào hỏi căn bản': 'Giới thiệu bản thân',
};

export const normalizeTopic = (topic: string) => LEGACY_TOPICS[topic] ?? topic;
/** 'B1+' counts as 'B1'. */
export const normalizeLevel = (level: string) => level.replace(/\+$/, '');
export const normalizeLanguage = (language: unknown) =>
  typeof language === 'string' && language in LANGUAGE_NAMES ? language : 'en';

export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** A whole number inside [min, max]; anything that is not a number becomes min. */
export function clampInt(value: unknown, min: number, max: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export const cleanText = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

/** Fisher-Yates: every order is equally likely (sort() with a random comparator is not). */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** How to build one sentence: its pattern with the slots left open, why, and the words worth knowing. */
export interface SentenceGuide {
  pattern: string;
  explanation: string;
  vocabulary: { word: string; meaning: string }[];
}

/** The AI's answer made safe to show, or null when there is nothing useful in it (or it just repeats the answer). */
export function parseGuide(raw: unknown, sentence: string): SentenceGuide | null {
  const data = (raw ?? {}) as { pattern?: unknown; explanation?: unknown; vocabulary?: unknown };
  const pattern = cleanText(data.pattern, 200);
  const bare = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (!pattern || bare(pattern) === bare(sentence)) return null;
  const vocabulary = (Array.isArray(data.vocabulary) ? data.vocabulary : [])
    .map((v) => ({ word: cleanText(v?.word, 80), meaning: cleanText(v?.meaning, 120) }))
    .filter((v) => v.word && v.meaning)
    .slice(0, 4);
  return { pattern, explanation: cleanText(data.explanation, 400), vocabulary };
}
