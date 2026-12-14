/** What the "Nghe" button of a tutor answer reads out, and whether an answer is already in Vietnamese. Plain functions. */
import { plainText } from './markdown.ts';

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
/** Browsers cut a long utterance off part of the way, so the text is handed over in short pieces. */
const PIECE = 180;

export interface SpokenPart {
  lang: 'en' | 'vi';
  text: string;
}

/** A fair share of the words carry Vietnamese marks. An English answer quoting a word or two is not one. */
export function mostlyVietnamese(text: string): boolean {
  const words = text.normalize('NFC').split(/\s+/).filter((w) => /\p{L}/u.test(w));
  return words.length > 0 && words.filter((w) => VIETNAMESE.test(w)).length / words.length >= 0.2;
}

function joined(pieces: string[], lang: SpokenPart['lang']): SpokenPart[] {
  const out: SpokenPart[] = [];
  for (const piece of pieces) {
    const last = out[out.length - 1];
    if (last && last.text.length + piece.length < PIECE) last.text += ` ${piece}`;
    else out.push({ lang, text: piece });
  }
  return out;
}

/**
 * An answer often mixes English sentences with a Vietnamese explanation, and one voice cannot say both. The button is
 * for hearing English, so the English sentences are read; an answer with no real English is read in Vietnamese.
 */
export function spokenParts(markdown: string): SpokenPart[] {
  const pieces = (plainText(markdown).normalize('NFC').match(/[^.!?:\n()“”"]+[.!?]*/g) ?? [])
    .map((p) => p.trim())
    .filter((p) => /\p{L}/u.test(p));
  const english = pieces.filter((p) => !VIETNAMESE.test(p));
  if (english.join(' ').split(/\s+/).length >= 3) return joined(english, 'en');
  return joined(pieces, 'vi');
}
