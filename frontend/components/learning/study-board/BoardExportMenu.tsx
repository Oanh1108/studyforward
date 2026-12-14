"use client";

import { useEffect, useRef, useState } from 'react';
import { Download, FileDown, ImageDown } from 'lucide-react';
import type { Editor } from '@tldraw/tldraw';
import { downloadBoardFile, downloadBoardImage } from './boardFile';

const item = 'flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--bg-subtle)]';

/** "Xuất file" in the board header: the board itself, or a picture of it. */
export function BoardExportMenu({ editor, name }: { editor: Editor | null; name: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    // capture: the drawing area keeps its own pointer events to itself
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const run = async (job: (editor: Editor) => Promise<string | null>) => {
    if (!editor) return;
    setNote(null);
    try {
      const message = await job(editor);
      if (message) setNote(message);
      else setOpen(false);
    } catch (err) {
      console.error(err);
      setNote('Không xuất được. Hãy thử lại.');
    }
  };

  return (
    <div ref={root} className="relative z-[1000]">
      <button
        type="button"
        disabled={!editor}
        aria-expanded={open}
        onClick={() => { setNote(null); setOpen((v) => !v); }}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-1.5 font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Xuất file</span>
        <span className="sr-only sm:hidden">Xuất file</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-10 mt-2 w-64 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-xl">
          <button
            type="button"
            className={item}
            onClick={() => void run(async (e) => { await downloadBoardFile(e, name); return null; })}
          >
            <FileDown className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>
              <span className="block font-bold text-[var(--text-primary)]">File bảng (.tldr)</span>
              <span className="block text-xs text-[var(--text-muted)]">Nhập lại để vẽ tiếp được</span>
            </span>
          </button>
          <button
            type="button"
            className={item}
            onClick={() => void run(async (e) => ((await downloadBoardImage(e, name)) ? null : 'Trang đang trống, chưa có gì để chụp.'))}
          >
            <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>
              <span className="block font-bold text-[var(--text-primary)]">Ảnh PNG</span>
              <span className="block text-xs text-[var(--text-muted)]">Trang đang xem, để gửi hoặc in</span>
            </span>
          </button>
          {note && <p role="alert" className="px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400">{note}</p>}
        </div>
      )}
    </div>
  );
}
