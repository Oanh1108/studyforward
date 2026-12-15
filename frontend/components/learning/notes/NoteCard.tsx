"use client";

import { useState } from 'react';
import { ArrowUpRight, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { jumpFor } from '@/lib/dictation/noteJump';
import type { StudyNote } from '@/lib/notesApi';
import { categoryOf } from '@/lib/notesFilter';
import { blueFill, CATEGORY, focusRing, ghostButton } from './noteStyle';

const day = (value: string) => new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const menuItem = `flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold ${focusRing}`;

export function NoteCard({ note, onOpen, onSave, onDelete }: {
  note: StudyNote;
  /** Back to where the note was written: the sentence, or the word book. */
  onOpen?: () => void;
  /** Answers whether it was saved; the text stays in the box when it was not. */
  onSave: (content: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [whole, setWhole] = useState(false);
  const category = categoryOf(note.targetType);
  const { label, Icon, tint, spine } = CATEGORY[category];
  const title = note.targetName || label;
  const long = note.content.length > 240 || note.content.split('\n').length > 6;
  const edited = new Date(note.updatedAt).getTime() - new Date(note.createdAt).getTime() > 1000;
  const link = jumpFor(note) ? 'Mở lại câu này' : category === 'vocab' ? 'Mở sổ từ' : null;

  const save = async () => {
    if (!draft?.trim() || saving) return;
    setSaving(true);
    if (await onSave(draft.trim())) setDraft(null);
    setSaving(false);
  };

  return (
    <li className={`flex flex-col gap-2.5 rounded-2xl border border-l-4 border-[var(--border)] ${spine} bg-[var(--bg-card)] p-4 shadow-sm transition hover:shadow-md motion-safe:hover:-translate-y-0.5`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold text-[var(--text-primary)]" title={title}>{title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${tint}`}><Icon className="h-3 w-3" aria-hidden />{label}</span>
            {category === 'video' && note.timestamp != null && <span className="font-mono font-bold">{clock(note.timestamp)}</span>}
            <span>{edited ? `Cập nhật ${day(note.updatedAt)}` : `Tạo ${day(note.createdAt)}`}</span>
          </p>
        </div>
        <ActionMenu
          label={`Tùy chọn ghi chú ${title}`}
          panelClassName="w-36"
          button={<MoreVertical className="h-4 w-4" aria-hidden />}
          buttonClassName={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
        >
          <button type="button" role="menuitem" onClick={() => setDraft(note.content)} className={`${menuItem} text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]`}><Pencil className="h-3.5 w-3.5" aria-hidden />Sửa</button>
          <button type="button" role="menuitem" onClick={onDelete} className={`${menuItem} text-rose-600 hover:bg-rose-500/10 dark:text-rose-300`}><Trash2 className="h-3.5 w-3.5" aria-hidden />Xóa</button>
        </ActionMenu>
      </div>

      {draft !== null ? (
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-2">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={10000} aria-label={`Sửa nội dung ${title}`} rows={6} autoFocus className={`w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-sm leading-relaxed text-[var(--text-primary)] ${focusRing}`} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className={ghostButton}>Hủy</button>
            <button type="submit" disabled={!draft.trim() || saving} className={`inline-flex min-h-10 cursor-pointer items-center rounded-xl px-4 text-sm font-bold disabled:opacity-50 ${blueFill} ${focusRing}`}>{saving ? 'Đang lưu...' : 'Lưu'}</button>
          </div>
        </form>
      ) : (
        <>
          <p className={`whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-secondary)] ${long && !whole ? 'line-clamp-6' : ''}`}>{note.content}</p>
          {long && <button type="button" onClick={() => setWhole((v) => !v)} aria-expanded={whole} className={`self-start cursor-pointer rounded text-xs font-bold text-[#1f5fa8] hover:underline dark:text-[#a8cdf5] ${focusRing}`}>{whole ? 'Thu gọn' : 'Xem thêm'}</button>}
        </>
      )}

      {link && onOpen && draft === null && (
        <button type="button" onClick={onOpen} className={`mt-auto inline-flex min-h-8 cursor-pointer items-center gap-1 self-start rounded-full bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-primary)] hover:text-[#1f5fa8] dark:hover:text-[#a8cdf5] ${focusRing}`}>
          {link}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </li>
  );
}
