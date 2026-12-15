// The interface is written in Vietnamese and translated for the courses taught in another language. The Vietnamese
// sentence is the key, so a sentence with no translation still reads, and the English course keeps Vietnamese.
import type { SupportedLanguage } from '../languages.ts';
import { messages } from './messages/index.ts';

export type Entry = { ko: string; ja: string; zh: string; th: string };
export type Messages = Record<string, Entry>;
export type Vars = Record<string, string | number>;

/** `{name}` in a sentence is filled from `vars`. */
export function fill(text: string, vars?: Vars): string {
  return vars ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole)) : text;
}

export function translate(language: SupportedLanguage, vietnamese: string, vars?: Vars): string {
  const entry = language === 'en' ? undefined : messages[vietnamese];
  return fill(entry ? entry[language as keyof Entry] || vietnamese : vietnamese, vars);
}

/** The locale tag for dates and numbers in the interface language. */
export const UI_LOCALE: Record<SupportedLanguage, string> = { en: 'vi-VN', ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN', th: 'th-TH' };
