import React from 'react';

export function FarmArt({ markup, label, className }: { markup: string; label?: string; className?: string }) {
  return <div role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={className} dangerouslySetInnerHTML={{ __html: markup }} />;
}

export const farmFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-card)]';
export const farmPrimary = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-3.5 text-xs font-extrabold text-[var(--on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${farmFocus}`;
export const farmQuiet = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 text-xs font-extrabold text-[var(--text-primary)] transition-colors hover:border-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-50 ${farmFocus}`;
