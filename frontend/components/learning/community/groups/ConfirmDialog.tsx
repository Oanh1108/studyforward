"use client";

import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { focusRing } from '../../dictation/PracticeParts';

const button = `inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-50 ${focusRing}`;

export interface Question {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => Promise<unknown>;
}

/** Asks before something that cannot be undone. Cancel, Escape or a click beside it leaves everything as it was. */
export function ConfirmDialog({ title, message, confirmLabel, action, onClose }: Question & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const confirm = async () => {
    setBusy(true);
    await action();
    onClose();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget && !busy) e.currentTarget.close(); }}
      className="m-auto w-[min(24rem,92vw)] rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/50"
    >
      <div className="p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 dark:text-red-300">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-base font-extrabold">{title}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{message}</p>
        <div className="mt-5 flex gap-2">
          {/* the safe answer has the focus, so Enter does not delete anything */}
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className={`${button} border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]`}>
            Hủy
          </button>
          <button type="button" disabled={busy} onClick={() => void confirm()} className={`${button} bg-red-600 text-white hover:bg-red-700`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
