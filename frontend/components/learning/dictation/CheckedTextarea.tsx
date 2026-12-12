'use client';

import { useRef, type Ref } from 'react';
import { markTyped } from '@/lib/dictation/typing';

/** A text box that underlines in red every word that cannot be right, as it is typed. */
export function CheckedTextarea({
  id, value, onChange, target, inputRef, placeholder, disabled, rows, box = 'px-4 py-3 text-lg leading-8', wrapper = 'min-h-28 flex-1',
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  target: string;
  inputRef?: Ref<HTMLTextAreaElement>;
  placeholder?: string;
  /** Typing is over (the answer was checked): the box is read-only and nothing is underlined. */
  disabled?: boolean;
  rows?: number;
  /** Padding and type size, shared by the text and the underlines behind it so they line up. */
  box?: string;
  /** Size of the whole box (min height, flex). */
  wrapper?: string;
}) {
  const behind = useRef<HTMLDivElement>(null);
  const shape = `${box} whitespace-pre-wrap break-words`;
  return (
    <div className={`relative rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] focus-within:border-[var(--brand)] focus-within:bg-[var(--bg-card)] focus-within:ring-4 focus-within:ring-[var(--brand)]/15 ${disabled ? 'opacity-80' : ''} ${wrapper}`}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div ref={behind} className={`${shape} text-transparent`}>
          {markTyped(target, value).map((piece, i) =>
            piece.wrong && !disabled ? (
              <span key={i} className="underline decoration-red-500 decoration-wavy decoration-2 underline-offset-4">{piece.text}</span>
            ) : (
              <span key={i}>{piece.text}</span>
            ),
          )}
          {'​'}
        </div>
      </div>
      <textarea
        id={id}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (behind.current) behind.current.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`;
        }}
        readOnly={disabled}
        rows={rows}
        autoComplete="off"
        spellCheck={false}
        autoCorrect="off"
        data-gramm="false"
        data-gramm_editor="false"
        data-enable-grammarly="false"
        placeholder={placeholder}
        className={`${shape} relative block h-full w-full resize-none overflow-y-auto bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none ${wrapper.includes('min-h') ? 'min-h-[inherit]' : ''}`}
      />
    </div>
  );
}
