"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Check, NotebookPen, Plus, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { jumpFor, requestJump } from '@/lib/dictation/noteJump';
import { notesApi, StudyNote } from '@/lib/notesApi';
import { categoryOf, NOTE_CATEGORIES, searchNotes, type NoteCategory } from '@/lib/notesFilter';
import { takeNotesTab, type NotesTab } from '@/lib/notesTab';
import { ConfirmDialog, type Question } from '../community/groups/ConfirmDialog';
import { ActiveTab } from '../types';
import { AUDIO_NOTE, NotedWords } from './NoteAudio';
import { NotebookArt } from './NotebookArt';
import { NoteCard } from './NoteCard';
import { blueFill, blueTint, CATEGORY, createButton, focusRing, ghostButton, surface } from './noteStyle';
import { SavedAudio } from './SavedAudio';

interface NoteTemplate {
  label: string;
  targetType: NoteCategory;
  targetName: string;
  content: string;
}

const NOTE_TEMPLATES: NoteTemplate[] = [
  { label: 'Cấu trúc ngữ pháp dễ nhầm', targetType: 'lesson', targetName: 'Ngữ pháp trọng tâm', content: '• Cấu trúc:\n• Cách dùng / Bẫy hay gặp:\n• Ví dụ tự đặt:' },
  { label: 'Từ vựng & Collocation đắt giá', targetType: 'vocab', targetName: 'Từ vựng mới', content: '• Từ / Cụm từ:\n• Nghĩa & Ngữ cảnh:\n• Câu ví dụ:' },
  { label: 'Lỗi nghe sai khi làm Dictation', targetType: 'video', targetName: 'Ghi chú luyện nghe', content: '• Câu gốc:\n• Chỗ mình nghe nhầm:\n• Quy tắc nối âm cần nhớ:' },
  { label: 'Tổng kết 3 điều học được hôm nay', targetType: 'general', targetName: 'Tổng kết ngày học', content: '3 điểm quan trọng nhất hôm nay:\n1. \n2. \n3. ' },
];

const EMPTY_DRAFT = { type: 'general' as NoteCategory, name: '', content: '' };
const field = `w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 text-sm text-[var(--text-primary)] ${focusRing}`;
const heading = 'px-1 text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]';

export function NotesView({ onNavigate }: { onNavigate?: (tab: ActiveTab, params?: Record<string, unknown>) => void }) {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [load, setLoad] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState<NoteCategory | 'all'>('all');
  // written notes, or the saved word lists to listen to
  const [tab, setTab] = useState<NotesTab>('notes');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  // counts the times the writing box was asked for, so each time it is brought into view; 0 while closed
  const [composing, setComposing] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const composer = useRef<HTMLFormElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);

  // a link from a lesson's note box can ask for the saved listening files
  useEffect(() => {
    const asked = takeNotesTab(window.sessionStorage);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (asked) setTab(asked);
  }, []);

  const fetchNotes = useCallback(
    () =>
      notesApi.getMyNotes().then(
        (data) => {
          setNotes(data);
          setLoad('ready');
        },
        // a later refresh that fails leaves what is already on the page
        () => setLoad((now) => (now === 'ready' ? now : 'failed')),
      ),
    [],
  );
  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes, attempt]);

  useEffect(() => {
    if (!composing) return;
    composer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    text.current?.focus({ preventScroll: true });
  }, [composing]);

  // the saved word lists are kept as notes of their own type, and shown only under their tab
  const written = useMemo(() => notes.filter((n) => (n.targetType as string) !== AUDIO_NOTE), [notes]);
  const audioSets = useMemo(() => notes.filter((n) => (n.targetType as string) === AUDIO_NOTE), [notes]);
  const counts = useMemo(() => {
    const out: Record<NoteCategory | 'all', number> = { all: written.length, general: 0, vocab: 0, lesson: 0, video: 0 };
    for (const n of written) out[categoryOf(n.targetType)] += 1;
    return out;
  }, [written]);
  const shown = useMemo(
    () => searchNotes(drawer === 'all' ? written : written.filter((n) => categoryOf(n.targetType) === drawer), search),
    [written, drawer, search],
  );

  const openComposer = () => {
    setTab('notes');
    setComposing((n) => n + 1);
  };

  const applyTemplate = (tpl: NoteTemplate) => {
    setDraft((now) => {
      // what the learner has written is kept: the frame goes under it
      const untouched = !now.content.trim() || NOTE_TEMPLATES.some((t) => t.content === now.content);
      return untouched ? { type: tpl.targetType, name: tpl.targetName, content: tpl.content } : { ...now, content: `${now.content}\n\n${tpl.content}` };
    });
    openComposer();
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.content.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await notesApi.createNote({ content: draft.content.trim(), targetType: draft.type, targetName: draft.name.trim() || CATEGORY[draft.type].label });
      setNotes((prev) => [created, ...prev]);
      setDraft(EMPTY_DRAFT);
      setComposing(0);
      // or the new note would be hidden by what was being looked for
      setSearch('');
      setDrawer((now) => (now === 'all' || now === draft.type ? now : 'all'));
    } catch {
      setErrorMsg('Không thể tạo ghi chú lúc này. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const update = async (id: number, content: string) => {
    setErrorMsg(null);
    try {
      const updated = await notesApi.updateNote(id, content);
      setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      return true;
    } catch {
      setErrorMsg('Không thể cập nhật ghi chú.');
      return false;
    }
  };

  const remove = async (id: number) => {
    const previous = notes;
    setNotes((prev) => prev.filter((n) => n.id !== id));
    try {
      await notesApi.deleteNote(id);
    } catch {
      setNotes(previous);
      setErrorMsg('Không thể xóa ghi chú.');
    }
  };

  const open = (note: StudyNote) => {
    if (!onNavigate) return;
    const jump = jumpFor(note);
    if (jump) {
      requestJump(jump);
      onNavigate('dictation');
    } else if (note.targetType === 'vocab') onNavigate('my-vocab');
  };

  return (
    <div className="w-full space-y-4 pb-24">
      <header className="relative flex flex-col overflow-hidden rounded-3xl border border-[#4a90e2]/25 bg-gradient-to-br from-[#d9eaff] via-[#eef6ff] to-white dark:from-[#17324f] dark:via-[var(--bg-card)] dark:to-[var(--bg-card)] md:flex-row">
        <div className="flex flex-1 flex-col items-start justify-center gap-2 p-5 md:px-6 md:py-3">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-extrabold text-[#1f5fa8] dark:bg-white/10 dark:text-[#a8cdf5]">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden /> Học thông minh – Ghi nhớ dễ dàng!
          </p>
          <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)] md:text-3xl">Sổ Tay Kiến Thức</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">Ghi chép ngắn gọn những bẫy ngữ pháp, cụm từ hay và lỗi nghe sai để ôn lại trước khi thi.</p>
          <button type="button" onClick={openComposer} className={createButton}>
            <Plus className="h-4 w-4" aria-hidden /> Trang ghi chú mới
          </button>
        </div>
        <div className="relative order-first h-36 md:order-last md:h-auto md:min-h-44 md:w-[20rem] lg:w-[26rem]">
          <Image src="/images/vocab-hero.jpg" alt="" fill sizes="(min-width: 1024px) 26rem, (min-width: 768px) 20rem, 100vw" loading="eager" className="object-cover object-[62%_40%] dark:brightness-90 md:[mask-image:linear-gradient(to_right,transparent,black_18%)]" />
        </div>
      </header>

      {errorMsg && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-700 dark:text-rose-300">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} aria-label="Đóng thông báo" className={`cursor-pointer rounded-lg p-1.5 hover:bg-rose-500/10 ${focusRing}`}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      <div role="group" aria-label="Chọn mục" className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-sm">
        {([['notes', 'Ghi chú'], ['audio', `Nghe lại (${audioSets.length})`]] as const).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-9 cursor-pointer rounded-full px-5 text-sm font-bold ${focusRing} ${tab === id ? blueFill : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'}`}>
            {name}
          </button>
        ))}
      </div>

      {tab === 'audio' && (
        <div className="space-y-4">
          <NotedWords name="Tất cả từ đã ghi chú" onSaved={() => void fetchNotes()} />
          <SavedAudio sets={audioSets} onDelete={remove} />
        </div>
      )}

      <div className={tab !== 'notes' ? 'hidden' : 'grid grid-cols-1 items-start gap-4 md:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]'}>
        <aside className="min-w-0 space-y-4">
          <nav aria-label="Ngăn ghi chú" className={`${surface} space-y-1.5 p-3`}>
            <h2 className={heading}>Ngăn ghi chú</h2>
            <ul className="flex gap-1.5 overflow-x-auto md:flex-col">
              {(['all', 'vocab', 'video', 'lesson', 'general'] as const).map((id) => {
                const { drawer: name, Icon, tint } = id === 'all' ? { drawer: 'Tất cả ghi chú', Icon: NotebookPen, tint: blueTint } : CATEGORY[id];
                const on = drawer === id;
                return (
                  <li key={id} className="shrink-0">
                    <button type="button" onClick={() => setDrawer(id)} aria-pressed={on} className={`flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border p-1 pr-3 text-left text-sm transition-colors ${focusRing} ${on ? 'border-[#4a90e2]/60 bg-[#4a90e2]/15 font-extrabold text-[var(--text-primary)]' : 'border-transparent font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'}`}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tint}`}><Icon className="h-4 w-4" aria-hidden /></span>
                      <span className="flex-1 whitespace-nowrap md:whitespace-normal">{name}</span>
                      <span className="text-xs font-bold tabular-nums">{counts[id]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <section aria-label="Khung ghi chú nhanh" className={`${surface} space-y-1.5 p-3`}>
            <h2 className={heading}>Khung ghi chú nhanh</h2>
            <ul className="flex gap-2 overflow-x-auto md:flex-col">
              {NOTE_TEMPLATES.map((tpl) => {
                const { Icon, tint } = CATEGORY[tpl.targetType];
                return (
                  <li key={tpl.label} className="w-56 shrink-0 md:w-auto">
                    <button type="button" onClick={() => applyTemplate(tpl)} className={`group flex h-full w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border)] p-2.5 text-left transition hover:border-amber-400 hover:bg-amber-500/10 motion-safe:hover:-translate-y-0.5 ${focusRing}`}>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tint}`}><Icon className="h-4 w-4" aria-hidden /></span>
                      <span className="flex-1 text-xs font-bold leading-snug text-[var(--text-primary)]">{tpl.label}</span>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-950 opacity-80 group-hover:opacity-100"><Plus className="h-3.5 w-3.5" aria-hidden /></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Tìm trong sổ tay" placeholder="Tìm nhanh trong sổ tay (từ khóa, tên bài học, cấu trúc)..." className={`min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] pl-11 pr-11 text-sm font-medium text-[var(--text-primary)] shadow-sm ${focusRing}`} />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Xóa từ khóa" className={`absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>

          {composing > 0 && (
            <form ref={composer} onSubmit={create} aria-label="Trang ghi chú mới" className="space-y-3 rounded-3xl border-2 border-amber-400/60 bg-[var(--bg-card)] p-4 shadow-md md:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--text-primary)]"><NotebookPen className="h-4 w-4 text-amber-500" aria-hidden /> Trang ghi chú mới</h2>
                <button type="button" onClick={() => setComposing(0)} aria-label="Đóng" className={`cursor-pointer rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}><X className="h-4 w-4" aria-hidden /></button>
              </div>
              <input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={200} aria-label="Tiêu đề ghi chú" placeholder="Tiêu đề / Chủ đề (VD: TOEIC Part 5)..." className={`${field} min-h-11 font-bold`} />
              <div role="group" aria-label="Ngăn của ghi chú" className="flex flex-wrap gap-1.5">
                {NOTE_CATEGORIES.map((type) => (
                  <button key={type} type="button" aria-pressed={draft.type === type} onClick={() => setDraft({ ...draft, type })} className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs font-bold ${focusRing} ${draft.type === type ? `border-[#2f6fb8] ${blueFill}` : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'}`}>
                    {CATEGORY[type].label}
                  </button>
                ))}
              </div>
              <textarea ref={text} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} maxLength={10000} rows={7} aria-label="Nội dung ghi chú" placeholder="Viết những điều bạn muốn ghi nhớ..." className={`${field} resize-y py-3 leading-relaxed`} />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setComposing(0)} className={ghostButton}>Hủy</button>
                <button type="submit" disabled={!draft.content.trim() || submitting} className={`${createButton} !min-h-10 disabled:pointer-events-none disabled:opacity-50`}>
                  <Check className="h-4 w-4" aria-hidden /> {submitting ? 'Đang lưu...' : 'Lưu vào sổ'}
                </button>
              </div>
            </form>
          )}

          {load === 'loading' ? (
            <div role="status" aria-label="Đang mở sổ tay" className="grid gap-3 xl:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 motion-safe:animate-pulse">
                  <div className="h-4 w-1/2 rounded-full bg-[var(--bg-muted)]" />
                  <div className="h-3 w-full rounded-full bg-[var(--bg-subtle)]" />
                  <div className="h-3 w-4/5 rounded-full bg-[var(--bg-subtle)]" />
                </div>
              ))}
            </div>
          ) : load === 'failed' ? (
            <div className={`${surface} flex flex-col items-center gap-3 p-10 text-center`}>
              <p role="alert" className="text-sm font-bold text-[var(--text-primary)]">Chưa mở được sổ tay. Kiểm tra mạng rồi thử lại nhé.</p>
              <button type="button" onClick={() => { setLoad('loading'); setAttempt((n) => n + 1); }} className={createButton}><RefreshCw className="h-4 w-4" aria-hidden /> Thử lại</button>
            </div>
          ) : written.length === 0 ? (
            composing === 0 && (
              <div className={`${surface} flex flex-col items-center gap-3 px-6 py-10 text-center`}>
                <NotebookArt />
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Sổ tay của bạn đang trống</h2>
                <p className="max-w-sm text-sm text-[var(--text-secondary)]">Bắt đầu ghi lại những kiến thức quan trọng để không bỏ lỡ điều gì nhé!</p>
                <button type="button" onClick={openComposer} className={createButton}><Plus className="h-4 w-4" aria-hidden /> Trang ghi chú mới</button>
              </div>
            )
          ) : shown.length === 0 ? (
            <div className={`${surface} flex flex-col items-center gap-3 p-10 text-center`}>
              <Search className="h-7 w-7 text-[#4a90e2]" aria-hidden />
              <h2 className="text-base font-extrabold text-[var(--text-primary)]">Không tìm thấy ghi chú phù hợp</h2>
              <p className="text-sm text-[var(--text-secondary)]">Thử đổi từ khóa hoặc xem tất cả các ngăn.</p>
              <button type="button" onClick={() => { setSearch(''); setDrawer('all'); }} className={`${ghostButton} border border-[var(--border)]`}>Xem tất cả ghi chú</button>
            </div>
          ) : (
            <ul aria-label="Danh sách ghi chú" className="grid items-start gap-3 xl:grid-cols-2 2xl:grid-cols-3">
              {shown.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onOpen={onNavigate && (() => open(note))}
                  onSave={(content) => update(note.id, content)}
                  onDelete={() => setQuestion({ title: 'Xóa ghi chú này?', message: `"${note.targetName || note.content.slice(0, 40)}" sẽ mất hẳn, không khôi phục được.`, confirmLabel: 'Xóa ghi chú', action: () => remove(note.id) })}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
      {question && <ConfirmDialog {...question} onClose={() => setQuestion(null)} />}
    </div>
  );
}
