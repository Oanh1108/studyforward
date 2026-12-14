"use client";

import { useState } from 'react';
import { todosApi, TodoItem } from '@/lib/todosApi';

const PRIORITIES = [
  { id: 'low', label: 'Thấp' },
  { id: 'medium', label: 'Trung bình' },
  { id: 'high', label: 'Cao' },
] as const;

const field =
  'w-full bg-[var(--bg-subtle)] border border-[var(--border)] focus:border-indigo-500 rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] outline-none';

/** `datetime-local` wants local time without a zone. */
function toInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** A task card opened for editing: Enter saves, Escape leaves it as it was. */
export function TodoEditor({
  todo,
  onSaved,
  onCancel,
}: {
  todo: TodoItem;
  onSaved: (todo: TodoItem) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(todo.title);
  const [note, setNote] = useState(todo.note ?? '');
  const [dueDate, setDueDate] = useState(() => toInput(todo.dueDate));
  const [priority, setPriority] = useState(todo.priority);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setFailed(false);
    const changes = {
      title: title.trim(),
      note: note.trim(),
      priority,
      // an untouched date is not sent back, so its seconds are not lost
      ...(dueDate === toInput(todo.dueDate)
        ? {}
        : { dueDate: dueDate ? new Date(dueDate).toISOString() : null }),
    };
    try {
      await todosApi.updateTodo(todo.id, changes);
      onSaved({ ...todo, ...changes });
    } catch {
      setFailed(true); // the typed text stays, to try again
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
      aria-label={`Chỉnh sửa: ${todo.title}`}
      className="bg-[var(--bg-card)] border border-indigo-500 rounded-2xl p-4 shadow-md space-y-3"
    >
      <input autoFocus aria-label="Tên việc" value={title} onChange={(e) => setTitle(e.target.value)} className={`${field} font-bold`} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input aria-label="Ghi chú" placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} className={`${field} md:col-span-2`} />
        <input type="datetime-local" aria-label="Hạn chót" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
      </div>

      {failed && (
        <p role="alert" className="text-xs font-bold text-rose-600 dark:text-rose-400">
          Không lưu được. Vui lòng thử lại.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Ưu tiên" className="flex items-center gap-1.5">
          {PRIORITIES.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={priority === p.id}
              onClick={() => setPriority(p.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                priority === p.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
            Hủy
          </button>
          <button type="submit" disabled={!title.trim() || saving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold cursor-pointer">
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </div>
    </form>
  );
}
