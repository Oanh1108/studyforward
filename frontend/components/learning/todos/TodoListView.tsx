"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  ChevronDown,
  ChevronUp,
  X,
  ListChecks,
} from 'lucide-react';
import { todosApi, TodoItem } from '@/lib/todosApi';
import { ActiveTab } from '../types';
import { TodoEditor } from './TodoEditor';

interface StudyTemplate {
  title: string;
  note: string;
  priority: 'low' | 'medium' | 'high';
  tag: string;
}

const STUDY_TEMPLATES: StudyTemplate[] = [
  {
    title: 'Ôn tập 20 từ vựng SRS hôm nay',
    note: 'Duy trì trí nhớ dài hạn với hệ thống lặp lại ngắt quãng',
    priority: 'high',
    tag: 'Từ vựng',
  },
  {
    title: 'Luyện nghe chép chính tả 1 bài Dictation',
    note: 'Tập trung nghe kỹ từng cụm từ và sửa lỗi sai',
    priority: 'medium',
    tag: 'Nghe',
  },
  {
    title: 'Thực hành 15 phút Speaking cùng AI',
    note: 'Cải thiện phát âm và phản xạ giao tiếp',
    priority: 'medium',
    tag: 'Nói',
  },
  {
    title: 'Hoàn thành 1 bài học trong lộ trình',
    note: 'Tiến thêm 1 bước tới mục tiêu điểm số',
    priority: 'high',
    tag: 'Lộ trình',
  },
];

const PRIORITY_CONFIG: Record<
  TodoItem['priority'],
  { label: string; badgeClass: string; stripeClass: string }
> = {
  high: {
    label: 'Ưu tiên cao',
    badgeClass:
      'text-rose-600 bg-rose-500/10 border-rose-500/20 dark:text-rose-400',
    stripeClass: 'bg-rose-500',
  },
  medium: {
    label: 'Trung bình',
    badgeClass:
      'text-amber-600 bg-amber-500/10 border-amber-500/20 dark:text-amber-400',
    stripeClass: 'bg-amber-500',
  },
  low: {
    label: 'Nhẹ nhàng',
    badgeClass:
      'text-emerald-600 bg-emerald-500/10 border-emerald-500/20 dark:text-emerald-400',
    stripeClass: 'bg-emerald-500',
  },
};

export function TodoListView({
  onNavigate,
}: {
  onNavigate?: (tab: ActiveTab, params?: Record<string, unknown>) => void;
}) {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick-add & details form
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [filter, setFilter] = useState<'active' | 'completed' | 'all'>('active');

  // one card at a time is open for editing; closing it puts the focus back on its pencil
  const [editingId, setEditingId] = useState<number | null>(null);
  const refocusId = useRef<number | null>(null);
  const closeEditor = (id: number) => {
    refocusId.current = id;
    setEditingId(null);
  };

  const loadTodos = useCallback(async () => {
    try {
      const data = await todosApi.getMyTodos();
      setTodos(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    todosApi
      .getMyTodos()
      .then((data) => {
        if (active) setTodos(data);
      })
      .catch((e) => {
        console.warn(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const createTodoItem = async (payload: {
    title: string;
    note?: string;
    dueDate?: string | null;
    priority: 'low' | 'medium' | 'high';
  }) => {
    if (!payload.title.trim() || submitting) return false;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await todosApi.createTodo({
        title: payload.title.trim(),
        note: payload.note?.trim() || '',
        dueDate: payload.dueDate ? new Date(payload.dueDate).toISOString() : null,
        priority: payload.priority,
      });
      setTodos((prev) => [created, ...prev]);
      return true;
    } catch {
      setErrorMsg('Không thể lưu mục tiêu lúc này. Vui lòng thử lại.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTodo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ok = await createTodoItem({ title, note, dueDate, priority });
    if (ok) {
      setTitle('');
      setNote('');
      setDueDate('');
      setPriority('medium');
      setShowAdvanced(false);
    }
  };

  const handleUseTemplate = async (tpl: StudyTemplate) => {
    await createTodoItem({
      title: tpl.title,
      note: tpl.note,
      priority: tpl.priority,
      dueDate: null,
    });
  };

  const toggleComplete = async (todo: TodoItem) => {
    const nextState = !todo.isCompleted;
    setTodos((prev) =>
      prev.map((t) => (t.id === todo.id ? { ...t, isCompleted: nextState } : t)),
    );
    try {
      await todosApi.updateTodo(todo.id, { isCompleted: nextState });
    } catch {
      void loadTodos();
    }
  };

  const handleDelete = async (id: number) => {
    const previous = todos;
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await todosApi.deleteTodo(id);
    } catch {
      setTodos(previous);
      setErrorMsg('Không thể xóa mục tiêu. Vui lòng thử lại.');
    }
  };

  const stats = useMemo(() => {
    const total = todos.length;
    const completed = todos.filter((t) => t.isCompleted).length;
    const active = total - completed;
    const highActive = todos.filter((t) => !t.isCompleted && t.priority === 'high').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, highActive, pct };
  }, [todos]);

  const filteredTodos = useMemo(() => {
    const priorityRank: Record<TodoItem['priority'], number> = {
      high: 0,
      medium: 1,
      low: 2,
    };
    return todos
      .filter((t) => {
        if (filter === 'active') return !t.isCompleted;
        if (filter === 'completed') return t.isCompleted;
        return true;
      })
      .sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [todos, filter]);

  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference * (1 - stats.pct / 100);

  return (
    <div className="w-full space-y-5 animate-fade-up pb-10">
      {/* ================= CLEAN PLANNER HEADER (NO GRADIENT BANNER) ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">
              Kế hoạch Học tập (To-do)
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Chia nhỏ mục tiêu lớn thành từng việc làm ngay hôm nay.
            </p>
          </div>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('focus')}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] border border-[var(--border)] text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Plane className="w-4 h-4" />
            Chuyến bay Tập trung
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:bg-rose-500/10 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= 2-COLUMN DAILY PLANNER ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT (8 cols): Quick-Add + Filter + Task Stream */}
        <div className="lg:col-span-8 space-y-4">
          {/* Quick-add form */}
          <form
            onSubmit={handleCreateTodo}
            className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 shadow-xs space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Thêm mục tiêu mới (VD: Làm 1 đề Listening Part 1-2)..."
                className="flex-1 bg-[var(--bg-subtle)] border border-[var(--border)] focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!title.trim() || submitting}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-sm shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Thêm việc
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase mr-1">
                  Ưu tiên:
                </span>
                {(['low', 'medium', 'high'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      priority === p
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border)]'
                    }`}
                  >
                    {p === 'high' ? 'Cao' : p === 'medium' ? 'Trung bình' : 'Thấp'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className="text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                Ghi chú & Hạn chót
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {showAdvanced && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border)]">
                <div className="md:col-span-2">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú thêm cho mục tiêu này..."
                    className="w-full bg-[var(--bg-subtle)] border border-[var(--border)] rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-[var(--bg-subtle)] border border-[var(--border)] rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}
          </form>

          {/* Filter Tabs */}
          <div className="flex gap-1.5 bg-[var(--bg-card)] border border-[var(--border)] p-1.5 rounded-xl w-max shadow-xs">
            <button
              onClick={() => setFilter('active')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                filter === 'active'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Đang làm ({stats.active})
            </button>
            <button
              onClick={() => setFilter('completed')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                filter === 'completed'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Đã xong ({stats.completed})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tất cả ({stats.total})
            </button>
          </div>

          {/* Tasks */}
          {loading ? (
            <div className="py-12 text-center text-[var(--text-muted)] font-bold animate-pulse">
              Đang tải kế hoạch...
            </div>
          ) : filteredTodos.length === 0 ? (
            <div className="bg-[var(--bg-card)] border border-dashed border-[var(--border)] rounded-2xl p-10 text-center space-y-2">
              <div className="text-3xl">🎯</div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {filter === 'completed'
                  ? 'Chưa có nhiệm vụ nào hoàn thành'
                  : 'Danh sách việc cần làm đang trống'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {filter === 'completed'
                  ? 'Hoàn thành nhiệm vụ ở tab Đang làm để tích lũy tiến độ.'
                  : 'Nhập mục tiêu ở ô phía trên hoặc chọn nhanh gợi ý ở cột bên phải.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTodos.map((todo) => {
                const isOverdue =
                  todo.dueDate && !todo.isCompleted && new Date(todo.dueDate) < new Date();
                const cfg = PRIORITY_CONFIG[todo.priority] ?? PRIORITY_CONFIG.medium;

                if (todo.id === editingId) {
                  return (
                    <TodoEditor
                      key={todo.id}
                      todo={todo}
                      onSaved={(saved) => {
                        setTodos((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
                        closeEditor(saved.id);
                      }}
                      onCancel={() => closeEditor(todo.id)}
                    />
                  );
                }

                return (
                  <div
                    key={todo.id}
                    className={`bg-[var(--bg-card)] border ${
                      isOverdue ? 'border-rose-400/60' : 'border-[var(--border)]'
                    } rounded-2xl p-4 shadow-xs hover:shadow-md transition-all group flex items-start gap-3.5 relative overflow-hidden`}
                  >
                    <div
                      className={`absolute left-0 top-0 bottom-0 w-1 ${
                        todo.isCompleted ? 'bg-emerald-500/40' : cfg.stripeClass
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => void toggleComplete(todo)}
                      aria-label={todo.isCompleted ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}
                      className={`w-6 h-6 shrink-0 rounded-full border-2 mt-0.5 ml-1 flex items-center justify-center transition-all cursor-pointer ${
                        todo.isCompleted
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 text-transparent hover:border-indigo-500'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`font-bold text-sm sm:text-base ${
                            todo.isCompleted
                              ? 'text-[var(--text-muted)] line-through'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {todo.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${cfg.badgeClass}`}
                        >
                          {cfg.label}
                        </span>
                        {todo.linkedType && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate &&
                              onNavigate(todo.linkedType === 'path' ? 'paths' : 'courses')
                            }
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center gap-1 cursor-pointer hover:bg-indigo-500/20"
                          >
                            <BookOpen className="w-3 h-3" /> Liên kết
                          </button>
                        )}
                      </div>

                      {todo.note && (
                        <p
                          className={`text-xs mt-1 ${
                            todo.isCompleted
                              ? 'text-[var(--text-muted)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {todo.note}
                        </p>
                      )}

                      {todo.dueDate && (
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-bold mt-2 ${
                            isOverdue ? 'text-rose-500' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Hạn: {new Date(todo.dueDate).toLocaleString('vi-VN')}
                          {isOverdue && ' • Quá hạn'}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!todo.isCompleted && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('focus')}
                          className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-indigo-500/15 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition cursor-pointer [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Học ngay
                        </button>
                      )}
                      <button
                        type="button"
                        ref={(el) => {
                          if (el && refocusId.current === todo.id) {
                            refocusId.current = null;
                            el.focus();
                          }
                        }}
                        onClick={() => setEditingId(todo.id)}
                        aria-label={`Chỉnh sửa: ${todo.title}`}
                        title="Chỉnh sửa"
                        className="p-2 text-[var(--text-muted)] hover:text-indigo-600 hover:bg-indigo-500/10 rounded-xl transition cursor-pointer [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(todo.id)}
                        aria-label="Xóa mục tiêu"
                        className="p-2 text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition cursor-pointer [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR (4 cols): Progress Ring + Suggested Study Missions */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Progress Ring Card */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0">
              <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="var(--bg-muted)"
                  strokeWidth="6"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-[var(--text-primary)] tabular-nums">
                {stats.pct}%
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[var(--text-muted)] uppercase">
                Tiến độ hôm nay
              </div>
              <div className="text-lg font-black text-[var(--text-primary)] tabular-nums">
                {stats.completed} / {stats.total} việc
              </div>
              <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1 mt-0.5">
                <Flame className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>{stats.highActive} việc ưu tiên cao</span>
              </div>
            </div>
          </div>

          {/* 1-Click Study Suggestions */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5 shadow-xs">
            <div className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider px-1">
              Gợi ý mục tiêu học tập
            </div>
            <div className="space-y-2">
              {STUDY_TEMPLATES.map((tpl) => {
                const cfg = PRIORITY_CONFIG[tpl.priority];
                return (
                  <button
                    key={tpl.title}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleUseTemplate(tpl)}
                    className="w-full text-left p-3 rounded-xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-transparent hover:border-indigo-400/40 transition-all flex items-center justify-between gap-2.5 group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                          {tpl.tag}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">•</span>
                        <span className={`text-[10px] font-bold ${cfg.badgeClass} px-1.5 rounded`}>
                          {cfg.label}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {tpl.title}
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 opacity-75 group-hover:opacity-100" />
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
