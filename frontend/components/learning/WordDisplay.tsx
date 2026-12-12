import React from 'react';
import { MyVocabularyWord } from '@/lib/myVocabApi';
import { getPrimaryReading } from '@/lib/languages';
import { Volume2 } from 'lucide-react';

interface WordDisplayProps {
  word: MyVocabularyWord;
  isReversed: boolean;
  showPhonetics: boolean;
  hidePhoneticsForTest?: boolean;
  hideWordText?: boolean;
  /** The caller puts the speaker elsewhere. */
  hideSpeaker?: boolean;
  onPronounce: (word: string, lang?: string, e?: React.MouseEvent) => void;
  size?: 'normal' | 'large';
  className?: string;
}

export function WordDisplay({
  word,
  isReversed,
  showPhonetics,
  hidePhoneticsForTest,
  hideWordText,
  hideSpeaker,
  onPronounce,
  size = 'large',
  className = '',
}: WordDisplayProps) {
  // Define helper to get meaning
  const getWordMeaning = (w: MyVocabularyWord) => {
    const legacy = w as MyVocabularyWord & {
      vietnameseMeaning?: string;
      definition?: string;
      translation?: string;
    };
    const val = legacy.meaning || legacy.vietnameseMeaning || legacy.definition || legacy.translation;
    return typeof val === 'string' ? val.trim() : '';
  };

  const displayText = isReversed ? getWordMeaning(word) : word.word;
  const phonetic = getPrimaryReading(word);
  // "other" only says the word class was never set
  const kind = word.partOfSpeech?.trim();
  const showKind = !isReversed && kind && !['khác', 'other'].includes(kind.toLowerCase());
  const showPhoneticText = !isReversed && showPhonetics && phonetic && !hidePhoneticsForTest;

  return (
    <div className={`flex flex-col items-center justify-center text-center relative ${className}`}>
      {!hideWordText && (
        <div className="flex flex-wrap items-center gap-2 justify-center mb-1">
          <div className={`font-black text-[var(--text-primary)] ${size === 'large' ? 'text-2xl sm:text-4xl tracking-tight' : 'text-xl sm:text-3xl'}`}>
            {displayText}
          </div>
          {showKind && (
            <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--brand-light)] text-[var(--brand-text)]">
              {kind}
            </span>
          )}
        </div>
      )}

      {showPhoneticText && !hideWordText && (
        <div className="text-xs sm:text-sm font-mono text-[var(--brand-text)] mt-1">
          {phonetic}
        </div>
      )}

      {/* Action Button: Pronounce */}
      {!hideSpeaker && <div className="absolute -right-10 top-0 sm:right-auto sm:relative sm:mt-3 flex items-center justify-center">
        <button
          title="Nghe phát âm (Ctrl)"
          aria-label="Phát âm từ"
          type="button"
          onClick={(e) => onPronounce(word.word, word.language, e)}
          className="p-1.5 sm:p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] text-[var(--text-secondary)] transition-all shadow-sm"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>}
    </div>
  );
}
