"use client";

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { StudyNote } from '@/lib/notesApi';
import { wordsInNote } from '@/lib/listening/noteWords';
import { AudioFile } from './NoteAudio';

/** The word lists the learner kept, each with its listening file. */
export function SavedAudio({ sets, onDelete }: { sets: StudyNote[]; onDelete: (id: number) => void }) {
  // deleting takes two clicks
  const [armed, setArmed] = useState<number | null>(null);
  if (!sets.length) {
    return <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">Chưa lưu bộ nào. Tạo file ở trên rồi bấm &quot;Lưu vào Nghe lại&quot;.</p>;
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {sets.map((set) => {
        const words = wordsInNote(set.content);
        const name = set.targetName || 'Từ đã ghi chú';
        return (
          <li key={set.id} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-[var(--text-primary)]">{name}</h3>
                <p className="text-xs text-[var(--text-muted)]">{words.length} từ · {new Date(set.createdAt).toLocaleDateString('vi-VN')}</p>
              </div>
              <button
                type="button"
                onClick={() => (armed === set.id ? onDelete(set.id) : setArmed(set.id))}
                onBlur={() => setArmed(null)}
                aria-label={armed === set.id ? `Bấm lần nữa để xóa ${name}` : `Xóa ${name}`}
                className={`flex h-8 shrink-0 items-center justify-center gap-1 rounded-full text-xs font-bold cursor-pointer ${armed === set.id ? 'bg-rose-600 px-3 text-white' : 'w-8 text-[var(--text-muted)] hover:text-rose-600'}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> {armed === set.id && 'Xóa?'}
              </button>
            </div>
            <p className="line-clamp-2 text-sm text-[var(--text-secondary)]">{words.join(' · ')}</p>
            <AudioFile words={words} name={name} />
          </li>
        );
      })}
    </ul>
  );
}
