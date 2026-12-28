"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Check,
  Trash2,
  Pencil,
  Flame,
  Clock,
  BookOpen,
  Calendar,
  Plane,
  Headphones,
  Mic,
  Compass,
  ListTodo,
  FileText,
  Sparkles,
  X,
} from 'lucide-react';
import { todosApi, TodoItem } from '@/lib/todosApi';
import { useAuth } from '@/lib/authContext';
import { UI_LOCALE } from '@/lib/i18n';
import { useT } from '@/lib/i18n/useT';
import { ActiveTab } from '../types';

const STORAGE_KEY = 'studyforward:todos-cache';

type DuePreset = 'today' | 'tomorrow' | 'weekend' | 'none';

interface StudyTemplate {
  title: string;
  note: string;
  priority: 'low' | 'medium' | 'high';
  tag: string;
  durationMinutes: number;
  iconKey: 'vocab' | 'listen' | 'speak' | 'path';
}

const STUDY_TEMPLATES: StudyTemplate[] = [
  {
    title: 'Ôn tập 20 từ vựng SRS hôm nay',
    note: 'Duy trì trí nhớ dài hạn với hệ thống lặp lại ngắt quãng',
    priority: 'high',
    tag: 'Từ vựng',
    durationMinutes: 15,
    iconKey: 'vocab',
  },
  {
    title: 'Luyện nghe chép chính tả 1 bài Dictation',
    note: 'Tập trung nghe nối âm và giới từ cuối câu',
    priority: 'medium',
    tag: 'Nghe',
    durationMinutes: 20,
    iconKey: 'listen',
  },
  {
    title: 'Thực hành 15 phút Speaking cùng AI',
    note: 'Cải thiện phát âm và phản xạ giao tiếp',
    priority: 'medium',
    tag: 'Nói',
    durationMinutes: 15,
    iconKey: 'speak',
  },
  {
    title: 'Hoàn thành 1 bài học trong lộ trình',
    note: 'Tiến thêm 1 bước tới mục tiêu điểm số',
    priority: 'high',
    tag: 'Lộ trình',
    durationMinutes: 25,
    iconKey: 'path',
  },
];

const TEMPLATE_ICON_MAP = {
  vocab: { Icon: BookOpen, bg: 'bg-rose-50 text-[#8C2332]' },
  listen: { Icon: Headphones, bg: 'bg-amber-50 text-amber-700' },
  speak: { Icon: Mic, bg: 'bg-sky-50 text-sky-700' },
  path: { Icon: Compass, bg: 'bg-emerald-50 text-emerald-700' },
};

const PRIORITY_CONFIG: Record<
  TodoItem['priority'],
  { label: string; dotClass: string; pillClass: string; activePillClass: string }
> = {
  low: {
    label: 'Thấp',
    dotClass: 'bg-emerald-500',
    pillClass: 'border-emerald-200 bg-emerald-50/70 text-emerald-700',
    activePillClass: 'border-emerald-600 bg-emerald-600 text-white',
  },
  medium: {
    label: 'Trung bình',
    dotClass: 'bg-amber-500',
    pillClass: 'border-amber-200 bg-amber-50/70 text-amber-700',
    activePillClass: 'border-amber-600 bg-amber-600 text-white',
  },
  high: {
    label: 'Cao',
    dotClass: 'bg-[#8C2332]',
    pillClass: 'border-rose-200 bg-rose-50/70 text-[#8C2332]',
    activePillClass: 'border-[#8C2332] bg-[#8C2332] text-white',
  },
};

function makeLocalUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function presetToIso(preset: DuePreset): string | null {
  if (preset === 'none') return null;
  const now = new Date();
  const target = new Date(now);
  target.setHours(23, 59, 0, 0);
  if (preset === 'tomorrow') {
    target.setDate(target.getDate() + 1);
  } else if (preset === 'weekend') {
    const day = target.getDay();
    const diff = day === 0 ? 0 : 7 - day;
    target.setDate(target.getDate() + diff);
  }
  return target.toISOString();
}

function formatDueLabel(
  iso: string | null | undefined,
  t: (key: string) => string,
  locale: string,
): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, today)) return t('Hôm nay');
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (sameDay(d, tomorrow)) return t('Ngày mai');
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
}

function inferCategory(title: string, linkedType?: string | null): string {
  if (linkedType === 'path') return 'Lộ trình';
  if (linkedType) return 'Khóa học';
  const lower = title.toLowerCase();
  if (lower.includes('nghe') || lower.includes('dictation') || lower.includes('listening')) return 'Nghe';
  if (lower.includes('nói') || lower.includes('speaking') || lower.includes('shadowing')) return 'Nói';
  if (lower.includes('từ vựng') || lower.includes('srs') || lower.includes('vocab')) return 'Từ vựng';
  if (lower.includes('lộ trình') || lower.includes('bài học')) return 'Lộ trình';
  return 'Học tập';
}

function readCachedTodos(): TodoItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedTodos(items: TodoItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function TodoListView({
  onNavigate,
}: {
  onNavigate?: (tab: ActiveTab, params?: Record<string, unknown>) => void;
}) {
  const t = useT();
  const { currentLanguage } = useAuth();
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick-add state
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [duePreset, setDuePreset] = useState<DuePreset>('today');
  const [showNoteInput, setShowNoteInput] = useState(false);

  const [filter, setFilter] = useState<'active' | 'completed' | 'all'>('active');

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  const todayDisplay = useMemo(() => {
    const formatted = new Intl.DateTimeFormat(UI_LOCALE[currentLanguage], {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [currentLanguage]);

  useEffect(() => {
    let active = true;
    const cached = readCachedTodos();
    if (cached.length > 0) {
      setTodos(cached);
    }
    todosApi
      .getMyTodos()
      .then((data) => {
        if (!active) return;
        setTodos(data);
        writeCachedTodos(data);
      })
      .catch(() => {
        // Keep cached todos when offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Ctrl/Cmd + K focuses quick-add input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateTodos = (updater: (prev: TodoItem[]) => TodoItem[]) => {
    setTodos((prev) => {
      const next = updater(prev);
      writeCachedTodos(next);
      return next;
    });
  };

  const createTodoItem = async (payload: {
    title: string;
    note?: string;
    dueDate?: string | null;
    priority: 'low' | 'medium' | 'high';
  }) => {
    const cleanTitle = payload.title.trim();
    if (!cleanTitle || submitting) return false;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await todosApi.createTodo({
        title: cleanTitle,
        note: payload.note?.trim() || '',
        dueDate: payload.dueDate ?? null,
        priority: payload.priority,
      });
      updateTodos((prev) => [created, ...prev]);
      return true;
    } catch {
      // Offline fallback using unique local id
      const fallbackId = Math.abs(
        makeLocalUid()
          .split('')
          .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 1),
      );
      const nowIso = new Date().toISOString();
      const localItem: TodoItem = {
        id: fallbackId,
        userId: 0,
        title: cleanTitle,
        note: payload.note?.trim() || '',
        dueDate: payload.dueDate ?? null,
        priority: payload.priority,
        isCompleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      updateTodos((prev) => [localItem, ...prev]);
      setErrorMsg(t('Chưa đồng bộ được lên máy chủ — đã lưu tạm trên trình duyệt.'));
      return true;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTodo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ok = await createTodoItem({
      title,
      note,
      dueDate: presetToIso(duePreset),
      priority,
    });
    if (ok) {
      setTitle('');
      setNote('');
      setPriority('medium');
      setDuePreset('today');
      setShowNoteInput(false);
    }
  };

  const existingTitles = useMemo(
    () => new Set(todos.map((t) => t.title.trim())),
    [todos],
  );

  const handleUseTemplate = async (tpl: StudyTemplate) => {
    const translatedTitle = t(tpl.title);
    if (existingTitles.has(translatedTitle)) return;
    await createTodoItem({
      title: translatedTitle,
      note: t(tpl.note),
      priority: tpl.priority,
      dueDate: presetToIso('today'),
    });
  };

  const handleApplyQuickSchedule = async (kind: '20m' | '45m') => {
    if (submitting) return;
    const items: Array<{ title: string; note: string; priority: 'low' | 'medium' | 'high' }> =
      kind === '20m'
        ? [
            { title: t('Ôn 15 từ vựng SRS'), note: t('Ôn tập nhanh từ vựng đến hạn'), priority: 'high' },
            { title: t('1 bài Dictation ngắn'), note: t('Nghe và chép lại chính xác từng câu'), priority: 'medium' },
          ]
        : [
            { title: t('Ôn tập 20 từ vựng SRS hôm nay'), note: t('Duy trì trí nhớ dài hạn với hệ thống lặp lại ngắt quãng'), priority: 'high' },
            { title: t('Luyện nghe chép chính tả 1 bài Dictation'), note: t('Tập trung nghe nối âm và giới từ cuối câu'), priority: 'medium' },
            { title: t('Thực hành 15 phút Speaking cùng AI'), note: t('Cải thiện phát âm và phản xạ giao tiếp'), priority: 'medium' },
          ];
    setSubmitting(true);
    setErrorMsg(null);
    const due = presetToIso('today');
    try {
      const created = await Promise.all(
        items.map((item) =>
          todosApi.createTodo({
            title: item.title,
            note: item.note,
            dueDate: due,
            priority: item.priority,
          }),
        ),
      );
      updateTodos((prev) => [...created.reverse(), ...prev]);
    } catch {
      const nowIso = new Date().toISOString();
      const fallbacks: TodoItem[] = items.map((item, idx) => ({
        id: Math.abs(Date.now() + idx * 97),
        userId: 0,
        title: item.title,
        note: item.note,
        dueDate: due,
        priority: item.priority,
        isCompleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      updateTodos((prev) => [...fallbacks.reverse(), ...prev]);
      setErrorMsg(t('Chưa đồng bộ được lên máy chủ — đã lưu tạm trên trình duyệt.'));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleComplete = async (todo: TodoItem) => {
    const nextState = !todo.isCompleted;
    updateTodos((prev) =>
      prev.map((t) => (t.id === todo.id ? { ...t, isCompleted: nextState } : t)),
    );
    try {
      await todosApi.updateTodo(todo.id, { isCompleted: nextState });
    } catch {
      // local cache keeps optimistic state
    }
  };

  const handleDelete = async (id: number) => {
    updateTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await todosApi.deleteTodo(id);
    } catch {
      // local cache keeps deletion
    }
  };

  const handleClearCompleted = async () => {
    const completedIds = todos.filter((t) => t.isCompleted).map((t) => t.id);
    if (completedIds.length === 0) return;
    updateTodos((prev) => prev.filter((t) => !t.isCompleted));
    await Promise.allSettled(completedIds.map((id) => todosApi.deleteTodo(id)));
  };

  const startInlineEdit = (todo: TodoItem) => {
    setEditingId(todo.id);
    setEditTitle(todo.title);
  };

  const saveInlineEdit = async (todo: TodoItem) => {
    const nextTitle = editTitle.trim();
    setEditingId(null);
    if (!nextTitle || nextTitle === todo.title) return;
    updateTodos((prev) =>
      prev.map((t) => (t.id === todo.id ? { ...t, title: nextTitle } : t)),
    );
    try {
      await todosApi.updateTodo(todo.id, { title: nextTitle });
    } catch {
      // local cache keeps edit
    }
  };

  const filteredTodos = useMemo(() => {
    return todos.filter((t) => {
      if (filter === 'active') return !t.isCompleted;
      if (filter === 'completed') return t.isCompleted;
      return true;
    });
  }, [todos, filter]);

  const stats = useMemo(() => {
    const total = todos.length;
    const completed = todos.filter((t) => t.isCompleted).length;
    const active = total - completed;
    const highActive = todos.filter((t) => !t.isCompleted && t.priority === 'high').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, highActive, percent };
  }, [todos]);

  const ringRadius = 23;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (stats.percent / 100) * ringCircumference;

  return (
    <div
      className="min-h-full w-full rounded-3xl px-4 py-5 sm:px-6 sm:py-6 animate-fade-up"
      style={{
        backgroundColor: '#FAF3F3',
        backgroundImage:
          'radial-gradient(circle at 92% 8%, rgba(236, 179, 189, 0.34) 0%, rgba(250, 243, 243, 0) 42%), radial-gradient(circle at 8% 92%, rgba(244, 200, 208, 0.3) 0%, rgba(250, 243, 243, 0) 42%)',
      }}
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8C2332] to-[#B63A4C] text-white shadow-sm">
              <ListTodo className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#231F20]">
                {t('Kế hoạch Học tập')}
              </h1>
              <p className="text-xs font-medium text-[#6E5A5D] sm:text-sm">{todayDisplay}</p>
            </div>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('focus')}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#8C2332] ring-1 ring-[#E8D0D3] shadow-sm transition-colors hover:bg-[#8C2332] hover:text-white hover:ring-[#8C2332] sm:text-sm"
            >
              <Plane className="h-4 w-4" aria-hidden="true" />
              <span>{t('Chuyến bay tập trung')}</span>
            </button>
          )}
        </header>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-[#8C2332]"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label={t('Đóng thông báo')}
              className="cursor-pointer rounded-lg p-1 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Bento 2-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column (8 cols) */}
          <div className="space-y-4 lg:col-span-8">
            {/* Quick-add Card */}
            <form
              onSubmit={handleCreateTodo}
              className="rounded-2xl border border-[#EFE2E4] bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FCEEEF] text-[#8C2332]"
                  >
                    <Plus className="h-4 w-4" />
                  </span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                        e.preventDefault();
                      }
                    }}
                    placeholder={t('Thêm mục tiêu mới...')}
                    aria-label={t('Thêm mục tiêu mới...')}
                    className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-[#231F20] placeholder:text-[#A39194] focus:outline-none"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <kbd className="hidden shrink-0 rounded-md border border-[#E6D2D4] bg-[#FAF4F5] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#8C7F80] sm:inline-flex">
                    Ctrl+K
                  </kbd>
                  <button
                    type="submit"
                    disabled={!title.trim() || submitting}
                    className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold transition-colors ${
                      !title.trim() || submitting
                        ? 'cursor-not-allowed bg-[#EDE2E3] text-[#9B898C]'
                        : 'cursor-pointer bg-[#8C2332] text-white shadow-sm hover:bg-[#761C29]'
                    }`}
                  >
                    {t('Thêm việc')}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F4EAEB] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-[#8E7A7D]">
                    {t('Ưu tiên:')}
                  </span>
                  {(['low', 'medium', 'high'] as const).map((p) => {
                    const cfg = PRIORITY_CONFIG[p];
                    const active = priority === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPriority(p)}
                        className={`cursor-pointer rounded-full border px-3 py-0.5 text-xs font-bold transition-colors ${
                          active
                            ? cfg.activePillClass
                            : 'border-[#E8D8DA] bg-[#FAF5F6] text-[#6E5A5D] hover:bg-[#F3E9EA]'
                        }`}
                      >
                        {t(cfg.label)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={duePreset}
                    onChange={(e) => setDuePreset(e.target.value as DuePreset)}
                    aria-label={t('Chọn hạn hoàn thành')}
                    className="cursor-pointer rounded-lg border border-[#E8D8DA] bg-[#FAF5F6] px-2.5 py-1 text-xs font-semibold text-[#524345] focus:border-[#8C2332] focus:outline-none"
                  >
                    <option value="today">{t('Hôm nay')}</option>
                    <option value="tomorrow">{t('Ngày mai')}</option>
                    <option value="weekend">{t('Cuối tuần')}</option>
                    <option value="none">{t('Không hạn')}</option>
                  </select>

                  <button
                    type="button"
                    aria-expanded={showNoteInput}
                    onClick={() => setShowNoteInput((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      showNoteInput
                        ? 'border-[#8C2332]/30 bg-[#FCEEEF] text-[#8C2332]'
                        : 'border-[#E8D8DA] bg-white text-[#6E5A5D] hover:bg-[#FAF5F6]'
                    }`}
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    <span>{t('+ Ghi chú')}</span>
                  </button>
                </div>
              </div>

              {showNoteInput && (
                <div className="mt-3 border-t border-[#F4EAEB] pt-3">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t('Ghi chú thêm cho mục tiêu này...')}
                    aria-label={t('Ghi chú mục tiêu')}
                    className="w-full rounded-xl border border-[#E8D8DA] bg-[#FAF5F6] px-3.5 py-2 text-xs font-medium text-[#231F20] placeholder:text-[#A39194] focus:border-[#8C2332] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </form>

            {/* Filter Bar (Dictation-style Segmented Control) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label={t('Lọc danh sách việc')}
                className="inline-flex rounded-xl border border-[#DFC7CA] bg-[#EAD6D8] p-1"
              >
                {(
                  [
                    { id: 'active', label: 'Đang làm', count: stats.active },
                    { id: 'completed', label: 'Đã xong', count: stats.completed },
                    { id: 'all', label: 'Tất cả', count: stats.total },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                        active
                          ? 'bg-white text-[#8C2332] shadow-sm'
                          : 'text-[#5C494C] hover:text-[#231F20]'
                      }`}
                    >
                      <span>{t(tab.label)}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                          active ? 'bg-[#FCEEEF] text-[#8C2332]' : 'bg-white/60 text-[#6E5A5D]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {stats.completed > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearCompleted()}
                  className="cursor-pointer text-xs font-bold text-[#8C2332] hover:underline"
                >
                  {t('Dọn việc đã xong')}
                </button>
              )}
            </div>

            {/* Task List */}
            {loading ? (
              <div className="rounded-2xl border border-[#EFE2E4] bg-white p-10 text-center text-sm font-bold text-[#8E7A7D]">
                {t('Đang tải kế hoạch...')}
              </div>
            ) : filteredTodos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFC7CA] bg-white/80 px-6 py-10 text-center">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FBECEF] text-[#8C2332]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-base font-bold text-[#231F20]">
                  {filter === 'completed'
                    ? t('Chưa có nhiệm vụ nào hoàn thành')
                    : t('Danh sách việc cần làm đang trống')}
                </p>
                <p className="mt-1 text-xs text-[#6E5A5D] sm:text-sm">
                  {filter === 'completed'
                    ? t('Hoàn thành nhiệm vụ ở tab Đang làm để tích lũy tiến độ.')
                    : t('Nhập mục tiêu ở ô phía trên hoặc chọn nhanh gói lịch học bên dưới.')}
                </p>
                {todos.length === 0 && (
                  <div className="mx-auto mt-5 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleApplyQuickSchedule('20m')}
                      className="cursor-pointer rounded-xl border border-rose-100 bg-white/80 p-3 text-left transition-colors hover:border-rose-300 hover:bg-rose-50/40 disabled:opacity-50"
                    >
                      <p className="text-xs font-extrabold text-[#8C2332]">{t('Gói 20 phút (Nhẹ nhàng)')}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#6E5A5D]">
                        {t('Ôn 15 từ vựng SRS + 1 bài Dictation ngắn')}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleApplyQuickSchedule('45m')}
                      className="cursor-pointer rounded-xl border border-rose-100 bg-white/80 p-3 text-left transition-colors hover:border-rose-300 hover:bg-rose-50/40 disabled:opacity-50"
                    >
                      <p className="text-xs font-extrabold text-[#8C2332]">{t('Gói 45 phút (Tập trung)')}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#6E5A5D]">
                        {t('Ôn 20 từ SRS + 1 bài Dictation + 15p Speaking AI')}
                      </p>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTodos.map((todo) => {
                  const cfg = PRIORITY_CONFIG[todo.priority] ?? PRIORITY_CONFIG.medium;
                  const dueText = formatDueLabel(todo.dueDate, t, UI_LOCALE[currentLanguage]);
                  const category = inferCategory(todo.title, todo.linkedType);
                  const isEditing = editingId === todo.id;

                  return (
                    <div
                      key={todo.id}
                      className="group flex items-start gap-3.5 rounded-2xl border border-[#EFE2E4] bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleComplete(todo)}
                        aria-label={
                          todo.isCompleted
                            ? t('Đánh dấu chưa xong: {title}', { title: todo.title })
                            : t('Đánh dấu hoàn thành: {title}', { title: todo.title })
                        }
                        aria-pressed={todo.isCompleted}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-colors ${
                          todo.isCompleted
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-[#D5C3C6] text-transparent hover:border-[#8C2332]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                void saveInlineEdit(todo);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            onBlur={() => void saveInlineEdit(todo)}
                            aria-label={t('Sửa tên mục tiêu')}
                            className="w-full rounded-lg border border-[#8C2332] bg-[#FAF5F6] px-2.5 py-1 text-sm font-bold text-[#231F20] focus:outline-none"
                          />
                        ) : (
                          <h3
                            onDoubleClick={() => startInlineEdit(todo)}
                            title={t('Nhấn đúp để sửa nhanh')}
                            className={`text-sm font-bold sm:text-base ${
                              todo.isCompleted ? 'text-[#9B898C] line-through' : 'text-[#231F20]'
                            }`}
                          >
                            {todo.title}
                          </h3>
                        )}

                        {todo.note && (
                          <p
                            className={`mt-1 text-xs ${
                              todo.isCompleted ? 'text-[#B2A2A5]' : 'text-[#6E5A5D]'
                            }`}
                          >
                            {todo.note}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 ${cfg.pillClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
                            {t(cfg.label)}
                          </span>
                          <span className="rounded-full bg-[#F5ECED] px-2.5 py-0.5 text-[#6E5A5D]">
                            {t(category)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#8E7A7D]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {t('{n} phút', { n: 20 })}
                          </span>
                          {dueText && (
                            <span className="inline-flex items-center gap-1 text-[#8E7A7D]">
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              {dueText}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => startInlineEdit(todo)}
                          aria-label={t('Chỉnh sửa: {title}', { title: todo.title })}
                          title={t('Chỉnh sửa')}
                          className="cursor-pointer rounded-xl p-2 text-[#8E7A7D] transition-colors hover:bg-[#FCEEEF] hover:text-[#8C2332]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(todo.id)}
                          aria-label={t('Xóa: {title}', { title: todo.title })}
                          title={t('Xóa')}
                          className="cursor-pointer rounded-xl p-2 text-[#8E7A7D] transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column (4 cols) */}
          <aside className="space-y-4 lg:col-span-4">
            {/* Compact Today's Progress Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#8C2332] to-[#B03244] px-4 py-3.5 text-white shadow-sm">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/10"
              />
              <div className="relative flex items-center gap-3.5">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="5"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={ringRadius}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute text-xs font-extrabold tabular-nums">
                    {stats.percent}%
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    {t('TIẾN ĐỘ HÔM NAY')}
                  </p>
                  <p className="text-lg font-extrabold tabular-nums leading-snug">
                    {t('{doneCount}/{totalCount} việc', { doneCount: stats.completed, totalCount: stats.total })}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-white/85">
                    <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                    <span className="tabular-nums">
                      {stats.total === 0
                        ? t('Bắt đầu bằng 1 mục tiêu nhỏ')
                        : stats.highActive === 0
                          ? t('Đã xong việc ưu tiên cao')
                          : t('Còn {n} việc ưu tiên cao', { n: stats.highActive })}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Study Goal Suggestions */}
            <div className="rounded-2xl border border-[#EFE2E4] bg-white p-4 shadow-sm">
              <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#6E5A5D]">
                {t('Gợi ý mục tiêu học tập')}
              </h2>
              <div className="space-y-2">
                {STUDY_TEMPLATES.map((tpl) => {
                  const translatedTitle = t(tpl.title);
                  const alreadyAdded = existingTitles.has(translatedTitle);
                  const { Icon, bg } = TEMPLATE_ICON_MAP[tpl.iconKey];
                  return (
                    <button
                      key={tpl.title}
                      type="button"
                      disabled={alreadyAdded || submitting}
                      onClick={() => void handleUseTemplate(tpl)}
                      aria-label={
                        alreadyAdded
                          ? t('Đã thêm: {title}', { title: translatedTitle })
                          : t('Thêm gợi ý: {title}', { title: translatedTitle })
                      }
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                        alreadyAdded
                          ? 'cursor-default border-[#CBEAD5] bg-[#F4FBF6]'
                          : 'cursor-pointer border-[#F2E7E8] bg-[#FCF9F9] hover:border-[#DFC7CA] hover:bg-[#FAF1F2]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            alreadyAdded ? 'bg-emerald-100 text-emerald-700' : bg
                          }`}
                        >
                          {alreadyAdded ? (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-snug text-[#231F20] sm:text-sm">
                            {translatedTitle}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-[#7B676A]">
                            {alreadyAdded ? (
                              <span className="font-semibold text-emerald-700">
                                {t('Đã thêm vào kế hoạch')}
                              </span>
                            ) : (
                              `${t(tpl.tag)} · ${t('{n} phút', { n: tpl.durationMinutes })}`
                            )}
                          </p>
                        </div>
                      </div>

                      {!alreadyAdded && (
                        <span
                          aria-hidden="true"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#8C2332] ring-1 ring-[#E8D0D3]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
