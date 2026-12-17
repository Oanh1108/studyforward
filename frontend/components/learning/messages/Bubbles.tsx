import { X } from 'lucide-react';
import { focusRing } from '../dictation/PracticeParts';

/** Three dots that rise in turn, with who is typing. */
export function TypingDots({ label }: { label: string }) {
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-2 px-1 text-xs font-semibold text-[var(--text-muted)]">
      <span aria-hidden="true" className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] px-2.5 py-2">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
      {label}
    </p>
  );
}

/** The line a message answers, shown small above the words. */
export function ReplyQuote({ name, text, mine = false }: { name: string; text: string; mine?: boolean }) {
  return (
    <span className={`mb-1 block max-w-full border-l-2 pl-2 text-xs ${mine ? 'border-white/60 text-white/85' : 'border-[var(--brand)]/60 text-[var(--text-secondary)]'}`}>
      <b className="block truncate font-bold">{name}</b>
      <span className="line-clamp-2 break-words">{text}</span>
    </span>
  );
}

/** What is being answered, above the box where the answer is written. */
export function ReplyBar({ name, text, onCancel }: { name: string; text: string; onCancel: () => void }) {
  return (
    <div className="mb-2 flex items-center gap-2 rounded-xl border-l-4 border-[var(--brand)] bg-[var(--bg-subtle)] py-1.5 pl-3 pr-1.5">
      <span className="min-w-0 flex-1 text-xs">
        <b className="block truncate font-bold text-[var(--text-primary)]">Đang trả lời {name}</b>
        <span className="block truncate text-[var(--text-secondary)]">{text}</span>
      </span>
      <button type="button" onClick={onCancel} aria-label="Bỏ trả lời" className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--bg-muted)] ${focusRing}`}>
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
