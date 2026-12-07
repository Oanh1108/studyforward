"use client";

import React, { useEffect, useRef, useState } from 'react';

/** A button with a small panel under it, opened by click (so it works on touch screens), closed by Escape or a click outside. */
export function ActionMenu({
  button,
  buttonClassName,
  label,
  panelClassName = 'w-52',
  closeOnPick = true,
  children,
}: {
  button: React.ReactNode;
  buttonClassName: string;
  /** Needed when the button shows only an icon. */
  label?: string;
  panelClassName?: string;
  /** Off for panels of checkboxes, where several choices are made before leaving. */
  closeOnPick?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)} className={buttonClassName}>
        {button}
      </button>
      {open && (
        <div
          role="menu"
          onClick={() => closeOnPick && setOpen(false)}
          className={`absolute right-0 top-full z-50 mt-1 max-w-[85vw] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow-md)] ${panelClassName}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
