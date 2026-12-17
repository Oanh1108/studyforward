"use client";

import React, { useState } from 'react';
import { Check, MessageSquare, Pencil, SquarePen, Trash2, X } from 'lucide-react';
import type { TutorSummary } from '@/lib/tutorApi';

const icon = 'flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]';

export function ChatSidebar({
  list,
  activeId,
  onNew,
  onOpen,
  onRename,
  onRemove,
}: {
  list: TutorSummary[];
  activeId: string | null;
  onNew: () => void;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onRemove: (id: string) => void;
}) {
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  // deleting cannot be undone, so it asks once more
  const [doomed, setDoomed] = useState<string | null>(null);
  const today = new Date().toDateString();
  const groups = [
    { name: 'Hôm nay', items: list.filter((c) => new Date(c.updatedAt).toDateString() === today) },
    { name: 'Trước đó', items: list.filter((c) => new Date(c.updatedAt).toDateString() !== today) },
  ].filter((g) => g.items.length);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing?.title.trim()) onRename(editing.id, editing.title.trim());
    setEditing(null);
  };

  return (
    <nav aria-label="Lịch sử trò chuyện" className="flex h-full w-64 flex-col gap-2 border-r border-[var(--border)] bg-[var(--bg-subtle)] p-2.5">
      <button type="button" onClick={onNew} className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-extrabold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
        <SquarePen className="h-3.5 w-3.5" aria-hidden /> Cuộc trò chuyện mới
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!list.length && (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
            <MessageSquare className="h-6 w-6 text-[var(--text-muted)]/60" aria-hidden />
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Các cuộc trò chuyện của bạn sẽ được lưu ở đây.
            </p>
          </div>
        )}
        {groups.map((g) => (
          <div key={g.name} className="mb-2">
            <p className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{g.name}</p>
            <ul>
              {g.items.map((c) => (
                <li key={c.id} className={`group flex items-center gap-0.5 rounded-xl ${c.id === activeId ? 'bg-[var(--brand-light)]' : 'hover:bg-[var(--bg-muted)]'}`}>
                  {editing?.id === c.id ? (
                    <form onSubmit={save} className="flex min-w-0 flex-1 items-center gap-0.5 p-1">
                      <input
                        autoFocus
                        aria-label="Tên cuộc trò chuyện"
                        value={editing.title}
                        maxLength={120}
                        onChange={(e) => setEditing({ id: c.id, title: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(null); } }}
                        className="min-w-0 flex-1 rounded-lg border border-[var(--brand)] bg-[var(--bg-card)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
                      />
                      <button type="submit" aria-label="Lưu tên" className={icon}><Check className="h-3.5 w-3.5" /></button>
                    </form>
                  ) : (
                    <>
                      <button type="button" aria-current={c.id === activeId ? 'true' : undefined} onClick={() => onOpen(c.id)} title={c.title} className="min-w-0 flex-1 cursor-pointer truncate rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
                        {c.title}
                      </button>
                      {doomed === c.id ? (
                        <>
                          <button type="button" onClick={() => { setDoomed(null); onRemove(c.id); }} className="cursor-pointer rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700">Xoá</button>
                          <button type="button" aria-label="Không xoá" onClick={() => setDoomed(null)} className={icon}><X className="h-3.5 w-3.5" /></button>
                        </>
                      ) : (
                        // always reachable by keyboard and on touch screens; on a mouse they appear on hover
                        <span className="flex md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                          <button type="button" aria-label={`Đổi tên ${c.title}`} onClick={() => setEditing({ id: c.id, title: c.title })} className={icon}><Pencil className="h-3.5 w-3.5" /></button>
                          <button type="button" aria-label={`Xoá ${c.title}`} onClick={() => setDoomed(c.id)} className={icon}><Trash2 className="h-3.5 w-3.5" /></button>
                        </span>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
