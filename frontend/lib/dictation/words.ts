/** The words of a practised sentence, and how each one is pronounced. */

export interface Pronunciation {
  ipa: string;
  /** A recording of the word, when the dictionary has one. */
  audio?: string;
  /** Set when the transcription belongs to the base word ("conversation" for "conversations"). */
  of?: string;
}

/** Too small to be worth listing as vocabulary; they can still be clicked in the sentence itself. */
const SMALL = new Set('a an the to of in on at for and or but so is are am be was were do does did can will i you he she it we they me him her us them my your his its our their this that these those with as if not no yes oh'.split(' '));

/** A word without the punctuation around it; apostrophes and hyphens inside stay. */
export const bareWord = (token: string) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/’/g, "'");

/** The words worth learning in a sentence, once each, in the order they are said. */
export function sentenceWords(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  text.split(/\s+/).forEach((token, i) => {
    let word = bareWord(token);
    const key = word.toLowerCase();
    if (word.length < 2 || !/\p{L}/u.test(word) || SMALL.has(key) || seen.has(key)) return;
    seen.add(key);
    // a capital that only marks the start of the sentence is not part of the word
    if (i === 0) word = word[0].toLowerCase() + word.slice(1);
    out.push(word);
  });
  return out;
}

/** What to look up when the dictionary has no transcription for the word as written. */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase();
  const forms: string[] = [];
  if (w.endsWith("'s")) forms.push(w.slice(0, -2));
  if (w.endsWith('ies')) forms.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) forms.push(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) forms.push(w.slice(0, -1));
  return [...new Set(forms)].filter((f) => f.length > 1);
}

interface DictionaryEntry {
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
}

/** The transcription and the recording to use from a dictionary answer, American ones first. */
export function pickPronunciation(entries: unknown): { ipa: string; audio?: string } {
  const list = (Array.isArray(entries) ? (entries as DictionaryEntry[]) : []).flatMap((e) => [...(e.phonetics ?? []), { text: e.phonetic, audio: '' }]);
  const american = list.find((p) => p.audio?.includes('-us'));
  const audio = american?.audio || list.find((p) => p.audio)?.audio;
  const ipa = american?.text || list.find((p) => p.text)?.text || '';
  return audio ? { ipa, audio } : { ipa };
}

const known = new Map<string, Promise<Pronunciation | null>>();

async function fromDictionary(word: string) {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (res.status === 404) return { ipa: '' };
  if (!res.ok) throw new Error(`dictionary: ${res.status}`);
  return pickPronunciation(await res.json());
}

/**
 * Dictionary first, then the base word, then `askElse` (the app's AI). Null when nobody knows. Answers are kept, but a
 * failure to reach the dictionary is not, so the next click tries again.
 */
export function pronunciationOf(word: string, askElse?: (word: string) => Promise<string | undefined>): Promise<Pronunciation | null> {
  const key = word.toLowerCase();
  let pending = known.get(key);
  if (!pending) {
    pending = (async () => {
      let reached = true;
      const look = (w: string) => fromDictionary(w).catch(() => ((reached = false), { ipa: '' }));
      const own = await look(key);
      if (own.ipa) return own;
      for (const base of baseForms(key)) {
        const found = await look(base);
        if (found.ipa) return { ipa: found.ipa, audio: 'audio' in own ? own.audio : undefined, of: base };
      }
      const ipa = await askElse?.(word).catch(() => undefined);
      if (ipa) return { ipa, audio: 'audio' in own ? own.audio : undefined };
      if (!reached) known.delete(key);
      return null;
    })();
    known.set(key, pending);
  }
  return pending;
}
