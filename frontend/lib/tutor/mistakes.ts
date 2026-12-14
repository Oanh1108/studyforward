import { canonicalWords } from '../dictation/text.ts';
import { checkDictation } from '../landing/dictationCheck.ts';

export interface MarkedWord {
  word: string;
  /** This word differs between what the learner said and the better sentence. */
  wrong: boolean;
}

export interface Mistakes {
  /** 0-100, how much of the sentence was already right; null when the learner spoke Vietnamese. */
  score: number | null;
  said: MarkedWord[];
  better: MarkedWord[];
  /** The right words the learner did not say, to practise one by one. */
  practise: string[];
}

const VIETNAMESE = /[ăâđêôơưàáạảãầấậẩẫằắặẳẵèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;

const wordsOf = (sentence: string) => sentence.split(/\s+/).filter((w) => canonicalWords(w).length > 0);
const bare = (word: string) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** What to show the learner about one sentence and the tutor's better version, or null when nothing was wrong. */
export function findMistakes(said: string, correction: string | undefined): Mistakes | null {
  const target = correction?.trim();
  if (!target) return null;
  const plain = (sentence: string) => wordsOf(sentence).map((word) => ({ word, wrong: false }));
  // a sentence asked in Vietnamese has no words to compare: only how to say it in English
  if (VIETNAMESE.test(said)) return { score: null, said: plain(said), better: plain(target), practise: [] };
  // only capitals or punctuation differ: what was said was right
  if (canonicalWords(said).join(' ') === canonicalWords(target).join(' ')) return null;

  const better = checkDictation(wordsOf(target).join(' '), said);
  const mine = checkDictation(wordsOf(said).join(' '), target);
  const total = better.cells.length + better.extra.length;
  const practise = new Map<string, string>();
  for (const cell of better.cells) {
    const word = bare(cell.word);
    if (cell.status !== 'ok' && word) practise.set(word.toLowerCase(), word);
  }
  return {
    score: total ? Math.round((better.correct / total) * 100) : 0,
    said: mine.cells.map((c) => ({ word: c.word, wrong: c.status !== 'ok' })),
    better: better.cells.map((c) => ({ word: c.word, wrong: c.status !== 'ok' })),
    practise: [...practise.values()],
  };
}
