"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Plus,
  BookOpen,
  Play,
  Layers,
  StickyNote,
  Pencil,
  Trash2,
  X,
  Check,
  ArrowUpRight,
  NotebookPen,
} from 'lucide-react';
import { jumpFor, requestJump } from '@/lib/dictation/noteJump';
import { notesApi, StudyNote } from '@/lib/notesApi';
import { AUDIO_NOTE, NotedWords } from './NoteAudio';
import { takeNotesTab } from '@/lib/notesTab';
import { SavedAudio } from './SavedAudio';
import { ActiveTab } from '../types';

type NoteCategory = 'all' | 'vocab' | 'video' | 'lesson' | 'general';

interface NoteTemplate {
  label: string;
  targetType: 'vocab' | 'lesson' | 'video' | 'general';
  targetName: string;
  content: string;
}

const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    label: 'Cấu trúc ngữ pháp dễ nhầm',
    targetType: 'lesson',
    targetName: 'Ngữ pháp trọng tâm',
    content: '• Cấu trúc:\n• Cách dùng / Bẫy hay gặp:\n• Ví dụ tự đặt:',
  },
  {
    label: 'Từ vựng & Collocation đắt giá',
    targetType: 'vocab',
    targetName: 'Từ vựng mới',
    content: '• Từ / Cụm từ:\n• Nghĩa & Ngữ cảnh:\n• Câu ví dụ:',
  },
  {
    label: 'Lỗi nghe sai khi làm Dictation',
    targetType: 'video',
    targetName: 'Ghi chú luyện nghe',
    content: '• Câu gốc:\n• Chỗ mình nghe nhầm:\n• Quy tắc nối âm cần nhớ:',
  },
  {
    label: 'Tổng kết 3 điều học được hôm nay',
    targetType: 'general',
    targetName: 'Tổng kết ngày học',
    content: '3 điểm quan trọng nhất hôm nay:\n1. \n2. \n3. ',
  },
];

const CATEGORY_META: Record<
  Exclude<NoteCategory, 'all'>,
  { label: string; badgeClass: string }
> = {
  vocab: {
    label: 'Từ vựng',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  },
  video: {
    label: 'Video / Nghe',
    badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
  },
  lesson: {
    label: 'Bài học',
    badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  },
  general: {
    label: 'Ghi chú chung',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
};

function normalizeCategory(type?: string | null): Exclude<NoteCategory, 'all'> {
  if (type === 'vocab') return 'vocab';
  if (type === 'video' || type === 'shadowing' || type === 'dictation') return 'video';
  if (type === 'lesson') return 'lesson';
  return 'general';
}

export function NotesView({
  onNavigate,
}: {
  onNavigate?: (tab: ActiveTab, params?: Record<string, unknown>) => void;
}) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory>('all');
  // written notes, or the saved word lists to listen to
  const [tab, setTab] = useState<'notes' | 'audio'>('notes');
  // a link from a lesson's note box can ask for the saved listening files
  useEffect(() => {
    const asked = takeNotesTab(window.sessionStorage);
    if (asked) setTab(asked);
  }, []);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');

  const [isCreating, setIsCreating] = useState(false);
  const [newTargetType, setNewTargetType] = useState<'vocab' | 'lesson' | 'video' | 'general'>('general');
  const [newTargetName, setNewTargetName] = useState('');
  const [newContent, setNewContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // the saved word lists are kept as notes of their own type, and shown only under their tab
  const written = useMemo(() => notes.filter((n) => (n.targetType as string) !== AUDIO_NOTE), [notes]);
  const audioSets = useMemo(() => notes.filter((n) => (n.targetType as string) === AUDIO_NOTE), [notes]);

  const fetchNotes = useCallback(async (q: string = '') => {
    try {
      const data = await notesApi.getMyNotes(q);
      setNotes(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    notesApi
      .getMyNotes('')
      .then((data) => {
        if (active) setNotes(data);
      })
      .catch((e) => {
        console.warn(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearch(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      void fetchNotes(val);
    }, 300);
  };

  const handleApplyTemplate = (tpl: NoteTemplate) => {
    setNewTargetType(tpl.targetType);
    setNewTargetName(tpl.targetName);
    setNewContent(tpl.content);
    setIsCreating(true);
  };

  const handleCreateNote = async () => {
    if (!newContent.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await notesApi.createNote({
        content: newContent.trim(),
        targetType: newTargetType,
        targetName: newTargetName.trim() || CATEGORY_META[newTargetType].label,
      });
      setNotes((prev) => [created, ...prev]);
      setNewContent('');
      setNewTargetName('');
      setNewTargetType('general');
      setIsCreating(false);
    } catch {
      setErrorMsg('Không thể tạo ghi chú lúc này. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateNote = async (id: number) => {
    if (!editContent.trim()) return;
    setErrorMsg(null);
    try {
      const updated = await notesApi.updateNote(id, editContent.trim());
      setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      setIsEditing(null);
    } catch {
      setErrorMsg('Không thể cập nhật ghi chú.');
    }
  };

  const handleDeleteNote = async (id: number) => {
    const previous = notes;
    setNotes((prev) => prev.filter((n) => n.id !== id));
    try {
      await notesApi.deleteNote(id);
    } catch {
      setNotes(previous);
      setErrorMsg('Không thể xóa ghi chú.');
    }
  };

  const formatTime = (seconds?: number | null) => {
    if (seconds == null) return '';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const renderIcon = (type?: string | null) => {
    const cat = normalizeCategory(type);
    if (cat === 'vocab') return <Layers className="w-3.5 h-3.5 text-emerald-500" />;
    if (cat === 'video') return <Play className="w-3.5 h-3.5 text-rose-500" />;
    if (cat === 'lesson') return <BookOpen className="w-3.5 h-3.5 text-blue-500" />;
    return <StickyNote className="w-3.5 h-3.5 text-amber-500" />;
  };

  const handleNoteClick = (note: StudyNote) => {
    if (!onNavigate) return;
    const jump = jumpFor(note);
    if (jump) {
      requestJump(jump);
      onNavigate('dictation');
    } else if (note.targetType === 'vocab') {
      onNavigate('my-vocab');
    }
  };

  const stats = useMemo(() => {
    let vocab = 0;
    let video = 0;
    let lesson = 0;
    let general = 0;
    for (const n of written) {
      const cat = normalizeCategory(n.targetType);
      if (cat === 'vocab') vocab++;
      else if (cat === 'video') video++;
      else if (cat === 'lesson') lesson++;
      else general++;
    }
    return { total: written.length, vocab, video, lesson, general };
  }, [written]);

  const filteredNotes = useMemo(() => {
    if (categoryFilter === 'all') return written;
    return written.filter((n) => normalizeCategory(n.targetType) === categoryFilter);
  }, [written, categoryFilter]);

  return (
    <div className="w-full space-y-5 animate-fade-up pb-10">
      {/* ================= WARM NOTEBOOK HEADER (NO GRADIENT BANNER) ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/25 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <NotebookPen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">
              Sổ Tay Kiến Thức
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Ghi chép ngắn gọn những bẫy ngữ pháp, cụm từ hay và lỗi nghe sai để ôn lại trước khi thi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating((prev) => !prev)}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-sm shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Trang ghi chú mới
        </button>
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

      <div role="group" aria-label="Chọn mục" className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
        {([['notes', 'Ghi chú'], ['audio', `Nghe lại (${audioSets.length})`]] as const).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-9 rounded-full px-4 text-sm font-bold cursor-pointer ${tab === id ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-secondary)]'}`}>
            {name}
          </button>
        ))}
      </div>

      {tab === 'audio' && (
        <div className="space-y-4">
          <NotedWords name="Tất cả từ đã ghi chú" onSaved={() => fetchNotes()} />
          <SavedAudio sets={audioSets} onDelete={handleDeleteNote} />
        </div>
      )}

      {/* ================= 2-COLUMN NOTEBOOK WORKSPACE ================= */}
      <div className={tab !== 'notes' ? 'hidden' : 'grid grid-cols-1 lg:grid-cols-[max-content_minmax(0,1fr)] gap-5 items-start'}>
        {/* LEFT SIDEBAR: Width fits content */}
        <aside className="space-y-4">
          {/* Notebook Folders */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 space-y-1.5 shadow-xs">
            <div className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider px-2 pb-1.5">
              Ngăn ghi chú
            </div>
            {(
              [
                { id: 'all', label: 'Tất cả ghi chú', count: stats.total, icon: NotebookPen },
                { id: 'vocab', label: 'Từ vựng & Collocation', count: stats.vocab, icon: Layers },
                { id: 'video', label: 'Video & Luyện nghe', count: stats.video, icon: Play },
                { id: 'lesson', label: 'Ngữ pháp & Bài học', count: stats.lesson, icon: BookOpen },
                { id: 'general', label: 'Ghi chú chung', count: stats.general, icon: StickyNote },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = categoryFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategoryFilter(item.id)}
                  className={`w-full px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-xs font-bold tabular-nums opacity-80">{item.count}</span>
                </button>
              );
            })}
          </div>

          {/* Notebook Prompts */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5 shadow-xs">
            <div className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider px-1">
              Khung ghi chú nhanh
            </div>
            <div className="space-y-1.5">
              {NOTE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-amber-500/10 border border-transparent hover:border-amber-400/40 transition-all flex items-center justify-between gap-2 group cursor-pointer"
                >
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {tpl.label}
                  </span>
                  <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 opacity-70 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN AREA: Search + Composer + Notes Stream */}
        <div className="min-w-0 space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={handleSearch}
              placeholder="Tìm nhanh trong sổ tay (từ khóa, tên bài học, cấu trúc)..."
              className="w-full bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl py-3 pl-11 pr-4 text-sm text-[var(--text-primary)] outline-none focus:border-amber-500 transition-colors shadow-xs font-medium"
            />
          </div>

          {/* Inline Composer */}
          {isCreating && (
            <div className="bg-[var(--bg-card)] border-2 border-amber-400/50 rounded-2xl p-5 shadow-md space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Trang ghi chú mới
                </span>
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="p-1 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newTargetName}
                  onChange={(e) => setNewTargetName(e.target.value)}
                  placeholder="Tiêu đề / Chủ đề (VD: TOEIC Part 5)..."
                  className="bg-[var(--bg-subtle)] border border-[var(--border)] focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)] outline-none"
                />
                <div className="flex flex-wrap gap-1.5 items-center">
                  {(['general', 'vocab', 'lesson', 'video'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewTargetType(t)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        newTargetType === t
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border)]'
                      }`}
                    >
                      {CATEGORY_META[t].label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="w-full h-32 bg-[var(--bg-subtle)] border border-[var(--border)] focus:border-amber-500 rounded-xl p-3.5 outline-none text-sm text-[var(--text-primary)] resize-none leading-relaxed"
                placeholder="Viết những điều bạn muốn ghi nhớ..."
                autoFocus
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 font-bold text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] rounded-xl cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateNote()}
                  disabled={!newContent.trim() || submitting}
                  className="px-5 py-2 font-bold text-xs bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Lưu vào sổ
                </button>
              </div>
            </div>
          )}

          {/* Notes List */}
          {loading ? (
            <div className="py-12 text-center text-[var(--text-muted)] font-bold animate-pulse">
              Đang mở sổ tay...
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="bg-[var(--bg-card)] border border-dashed border-[var(--border)] rounded-2xl p-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <StickyNote className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {search || categoryFilter !== 'all'
                  ? 'Không tìm thấy ghi chú phù hợp'
                  : 'Sổ tay của bạn đang trống'}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto">
                {search || categoryFilter !== 'all'
                  ? 'Thử đổi từ khóa tìm kiếm hoặc chọn ngăn ghi chú khác bên trái.'
                  : 'Bấm một khung ghi chú nhanh ở cột bên trái hoặc nhấn "Trang ghi chú mới" để bắt đầu.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredNotes.map((note) => {
                const cat = normalizeCategory(note.targetType);
                const meta = CATEGORY_META[cat];
                const isClickableLink = !!jumpFor(note) || cat === 'vocab';

                return (
                  <div
                    key={note.id}
                    className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 hover:shadow-md transition-all group flex flex-col"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <button
                        type="button"
                        onClick={() => handleNoteClick(note)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors ${meta.badgeClass} ${
                          isClickableLink ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                        }`}
                      >
                        {renderIcon(note.targetType)}
                        <span className="truncate max-w-[150px]">{note.targetName || meta.label}</span>
                        {cat === 'video' && note.timestamp != null && (
                          <span className="text-[11px] font-mono bg-rose-500/15 text-rose-600 dark:text-rose-300 px-1.5 py-0.5 rounded">
                            {formatTime(note.timestamp)}
                          </span>
                        )}
                        {isClickableLink && <ArrowUpRight className="w-3 h-3 shrink-0" />}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditing(note.id);
                            setEditContent(note.content);
                          }}
                          aria-label="Sửa ghi chú"
                          className="p-1.5 text-[var(--text-muted)] hover:text-amber-600 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.id)}
                          aria-label="Xóa ghi chú"
                          className="p-1.5 text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing === note.id ? (
                      <div className="mt-1 flex-1 flex flex-col">
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full h-24 p-2.5 text-sm bg-[var(--bg-subtle)] border border-[var(--border)] rounded-xl outline-none focus:border-amber-500 resize-none flex-1"
                          autoFocus
                        />
                        <div className="flex justify-end gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => setIsEditing(null)}
                            className="px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] rounded-lg cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleUpdateNote(note.id)}
                            className="px-3.5 py-1.5 text-xs font-bold bg-amber-500 text-white rounded-lg shadow-sm cursor-pointer"
                          >
                            Lưu
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[var(--text-primary)] text-sm whitespace-pre-wrap leading-relaxed flex-1">
                        {note.content}
                      </p>
                    )}

                    <div className="text-[11px] text-[var(--text-muted)] mt-3 pt-2 border-t border-[var(--border)] font-medium">
                      {new Date(note.updatedAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
