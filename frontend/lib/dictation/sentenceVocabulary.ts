/** Asks the server for the words and phrases of a sentence, and remembers the answers in this browser. */

import { myVocabApi } from '../myVocabApi';

export interface SentenceItem {
  text: string;
  kind: 'word' | 'phrase';
  ipa: string;
  meaning: string;
}

const CACHE_KEY = 'sf-sentence-vocab-v1';
const MAX_KEPT = 300;

const pending = new Map<string, Promise<SentenceItem[]>>();

function stored(): Record<string, SentenceItem[]> {
  try {
    return JSON.parse(window.localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

function keep(sentence: string, items: SentenceItem[]) {
  try {
    const all = Object.entries({ ...stored(), [sentence]: items });
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(all.slice(-MAX_KEPT))));
  } catch {
    /* storage full or blocked: asked again next time */
  }
}

export function analyseSentence(sentence: string): Promise<SentenceItem[]> {
  const known = stored()[sentence];
  if (known?.length) return Promise.resolve(known);
  let request = pending.get(sentence);
  if (!request) {
    request = myVocabApi
      .sentenceVocabulary(sentence)
      .then((res) => {
        if (!res.items?.length) throw new Error('no words');
        keep(sentence, res.items);
        return res.items;
      })
      .finally(() => pending.delete(sentence));
    pending.set(sentence, request);
  }
  return request;
}
