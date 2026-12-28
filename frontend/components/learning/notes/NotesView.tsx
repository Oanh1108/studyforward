"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { jumpFor, requestJump } from '@/lib/dictation/noteJump';
import { notesApi, type StudyNote } from '@/lib/notesApi';
import { searchNotes, type NoteCategory } from '@/lib/notesFilter';
import { takeNotesTab, type NotesTab } from '@/lib/notesTab';
import { toast } from '@/lib/toastStore';
import { useT } from '@/lib/i18n/useT';
import { ConfirmDialog, type Question } from '../community/groups/ConfirmDialog';
import type { ActiveTab } from '../types';
import { AUDIO_NOTE } from './NoteAudio';
import { FlashcardReviewModal } from './FlashcardReviewModal';
import {
  categoryOfNote,
  parseNoteDoc,
  serializeNoteDoc,
  type NoteDoc,
  type QuickTemplate,
} from './noteDoc';
import { NoteEditorCanvas } from './NoteEditorCanvas';
import { NotesListPane } from './NotesListPane';
import { NotesSidebar } from './NotesSidebar';
import { RelistenStudio } from './RelistenStudio';

const AUTOSAVE_MS = 450;

export function NotesView({
  onNavigate,
}: {
  onNavigate?: (tab: ActiveTab, params?: Record<string, unknown>) => void;
}) {
  const t = useT();
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [load, setLoad] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<NotesTab>('notes');
  const [drawer, setDrawer] = useState<NoteCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpenSidebar, setMobileOpenSidebar] = useState(false);
  const [mobileEditing, setMobileEditing] = useState(false);

  // Local draft doc for the currently selected note so typing is instant and debounced 450ms
  const [editingDoc, setEditingDoc] = useState<NoteDoc | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ id: number; content: string } | null>(null);

  const [reviewState, setReviewState] = useState<{ open: boolean; initialIndex: number }>({
    open: false,
    initialIndex: 0,
  });
  const [question, setQuestion] = useState<Question | null>(null);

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
        () => setLoad((now) => (now === 'ready' ? now : 'failed')),
      ),
    [],
  );

  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes, attempt]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    try {
      const updated = await notesApi.updateNote(pending.id, pending.content);
      setNotes((prev) => prev.map((n) => (n.id === pending.id ? updated : n)));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('saved');
      toast.error(t('Không thể lưu thay đổi ghi chú.'));
    }
  }, [t]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const written = useMemo(
    () => notes.filter((n) => (n.targetType as string) !== AUDIO_NOTE),
    [notes],
  );
  const audioSets = useMemo(
    () => notes.filter((n) => (n.targetType as string) === AUDIO_NOTE),
    [notes],
  );

  const counts = useMemo(() => {
    const out: Record<NoteCategory | 'all', number> = {
      all: written.length,
      general: 0,
      vocab: 0,
      lesson: 0,
      video: 0,
    };
    for (const n of written) out[categoryOfNote(n)] += 1;
    return out;
  }, [written]);

  const masteredCount = useMemo(
    () => written.filter((n) => parseNoteDoc(n).mastered).length,
    [written],
  );

  const shown = useMemo(
    () =>
      searchNotes(
        drawer === 'all' ? written : written.filter((n) => categoryOfNote(n) === drawer),
        search,
      ),
    [written, drawer, search],
  );

  // Keep a valid selected note when notes load
  useEffect(() => {
    if (load !== 'ready') return;
    if (selectedId !== null && written.some((n) => n.id === selectedId)) return;
    const first = shown[0] ?? written[0] ?? null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedId(first ? first.id : null);
    setEditingDoc(first ? parseNoteDoc(first) : null);
  }, [load, selectedId, shown, written]);

  const selectedNote = useMemo(
    () => written.find((n) => n.id === selectedId) ?? null,
    [written, selectedId],
  );

  const selectNote = (id: number) => {
    if (id === selectedId) {
      setMobileEditing(true);
      return;
    }
    void flushPendingSave();
    const target = written.find((n) => n.id === id) ?? null;
    setSelectedId(id);
    setEditingDoc(target ? parseNoteDoc(target) : null);
    setSaveStatus('saved');
    setMobileEditing(true);
  };

  const scheduleSave = (id: number, nextDoc: NoteDoc) => {
    const serialized = serializeNoteDoc(nextDoc);
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, content: serialized } : n)));
    pendingSaveRef.current = { id, content: serialized };
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushPendingSave();
    }, AUTOSAVE_MS);
  };

  const handleChangeDoc = (updater: (prev: NoteDoc) => NoteDoc) => {
    if (!selectedNote || !editingDoc) return;
    const nextDoc = updater(editingDoc);
    setEditingDoc(nextDoc);
    scheduleSave(selectedNote.id, nextDoc);
  };

  const handleChangeCategory = (cat: NoteCategory) => {
    if (!selectedNote || !editingDoc) return;
    const nextDoc: NoteDoc = { ...editingDoc, category: cat };
    setEditingDoc(nextDoc);
    scheduleSave(selectedNote.id, nextDoc);
  };

  const createNoteWithDoc = async (category: NoteCategory, doc: NoteDoc) => {
    await flushPendingSave();
    try {
      const created = await notesApi.createNote({
        content: serializeNoteDoc({ ...doc, category }),
        targetType: category,
      });
      setNotes((prev) => [created, ...prev]);
      setTab('notes');
      setSearch('');
      setDrawer((now) => (now === 'all' || now === category ? now : 'all'));
      setSelectedId(created.id);
      setEditingDoc(parseNoteDoc(created));
      setSaveStatus('saved');
      setMobileEditing(true);
    } catch {
      toast.error(t('Không thể tạo ghi chú lúc này. Vui lòng thử lại.'));
    }
  };

  const createBlank = () => {
    const cat: NoteCategory = drawer === 'all' ? 'general' : drawer;
    void createNoteWithDoc(cat, {
      title: '',
      tags: [],
      pinned: false,
      mastered: false,
      category: cat,
      blocks: [],
      body: '',
    });
  };

  const applyTemplate = (tpl: QuickTemplate) => {
    void createNoteWithDoc(tpl.category, {
      ...tpl.doc,
      title: t(tpl.doc.title),
      blocks: tpl.doc.blocks.map((b) => ({
        ...b,
        text: b.kind === 'example' ? b.text : t(b.text),
      })),
      category: tpl.category,
    });
  };

  const deleteNote = async (id: number) => {
    if (pendingSaveRef.current?.id === id) {
      pendingSaveRef.current = null;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    }
    const previous = notes;
    const remaining = written.filter((n) => n.id !== id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (selectedId === id) {
      const next = remaining[0] ?? null;
      setSelectedId(next ? next.id : null);
      setEditingDoc(next ? parseNoteDoc(next) : null);
      setMobileEditing(false);
    }
    try {
      await notesApi.deleteNote(id);
      toast.info(t('Đã xóa trang ghi chú.'));
    } catch {
      setNotes(previous);
      toast.error(t('Không thể xóa ghi chú.'));
    }
  };

  const handleToggleMastered = (noteId: number, nextMastered: boolean) => {
    const target = written.find((n) => n.id === noteId);
    if (!target) return;
    const nextDoc: NoteDoc = { ...parseNoteDoc(target), mastered: nextMastered };
    const serialized = serializeNoteDoc(nextDoc);
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, content: serialized } : n)));
    if (selectedId === noteId) setEditingDoc(nextDoc);
    void notesApi.updateNote(noteId, serialized).catch(() => {
      toast.error(t('Chưa cập nhật được trạng thái ghi nhớ.'));
    });
  };

  const jumpToSource = (note: StudyNote) => {
    if (!onNavigate) return;
    const jump = jumpFor(note);
    if (jump) {
      requestJump(jump);
      onNavigate('dictation');
    } else if (note.targetType === 'vocab') {
      onNavigate('my-vocab');
    }
  };

  if (load === 'loading') {
    return (
      <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] w-full items-center justify-center rounded-2xl border border-zinc-200/80 bg-white md:h-[calc(100dvh-3.5rem)]">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" aria-label={t('Đang tải sổ tay')} />
      </div>
    );
  }

  if (load === 'failed') {
    return (
      <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-8 text-center md:h-[calc(100dvh-3.5rem)]">
        <p className="text-sm font-bold text-rose-600">{t('Không tải được sổ tay lúc này.')}</p>
        <button
          type="button"
          onClick={() => {
            setLoad('loading');
            setAttempt((a) => a + 1);
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-zinc-900 px-4 text-xs font-bold text-white hover:bg-zinc-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> {t('Thử lại')}
        </button>
      </div>
    );
  }

  const activeCategory: NoteCategory = selectedNote
    ? editingDoc?.category ?? categoryOfNote(selectedNote)
    : 'general';

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xs md:h-[calc(100dvh-3.5rem)]">
      {/* Cột 1: Ngăn ghi chú & Điều hướng */}
      <NotesSidebar
        tab={tab}
        onTabChange={setTab}
        drawer={drawer}
        onDrawerChange={(d) => {
          setDrawer(d);
          setMobileEditing(false);
        }}
        counts={counts}
        audioCount={audioSets.length}
        masteredCount={masteredCount}
        totalCount={written.length}
        onApplyTemplate={applyTemplate}
        onStartFlashcards={() => setReviewState({ open: true, initialIndex: 0 })}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpenSidebar}
        onCloseMobile={() => setMobileOpenSidebar(false)}
      />

      {tab === 'notes' ? (
        <>
          {/* Cột 2: Danh sách ghi chú */}
          <NotesListPane
            drawer={drawer}
            notes={shown}
            selectedId={selectedId}
            search={search}
            onSearchChange={setSearch}
            onSelect={selectNote}
            onCreateBlank={createBlank}
            sidebarCollapsed={sidebarCollapsed}
            onOpenSidebar={() => {
              if (window.innerWidth >= 1024) setSidebarCollapsed(false);
              else setMobileOpenSidebar(true);
            }}
            hiddenOnMobile={mobileEditing && Boolean(selectedNote)}
          />

          {/* Cột 3: Trình soạn thảo học tập */}
          <div className={`min-w-0 flex-1 ${mobileEditing && selectedNote ? 'flex' : 'hidden md:flex'}`}>
            <NoteEditorCanvas
              note={selectedNote}
              doc={editingDoc}
              category={activeCategory}
              saveStatus={saveStatus}
              onChangeDoc={handleChangeDoc}
              onChangeCategory={handleChangeCategory}
              onDelete={() => {
                if (!selectedNote) return;
                setQuestion({
                  title: t('Xóa trang ghi chú này?'),
                  message: t('Nội dung sẽ bị xóa vĩnh viễn và không thể khôi phục.'),
                  confirmLabel: t('Xóa trang'),
                  action: () => deleteNote(selectedNote.id),
                });
              }}
              onReviewCard={() => {
                if (!selectedNote) return;
                const idx = Math.max(0, written.findIndex((n) => n.id === selectedNote.id));
                setReviewState({ open: true, initialIndex: idx });
              }}
              onJumpSource={selectedNote ? () => jumpToSource(selectedNote) : undefined}
              onBackMobile={() => setMobileEditing(false)}
              onCreateBlank={createBlank}
              onApplyTemplate={applyTemplate}
            />
          </div>
        </>
      ) : (
        <RelistenStudio
          notes={written}
          audioSets={audioSets}
          sidebarCollapsed={sidebarCollapsed}
          onOpenSidebar={() => {
            if (window.innerWidth >= 1024) setSidebarCollapsed(false);
            else setMobileOpenSidebar(true);
          }}
          onCreateListeningNote={() => {
            const listeningTpl = {
              title: t('Lỗi nghe dễ bẫy'),
              tags: ['listening', 'part2'],
              pinned: false,
              mastered: false,
              blocks: [
                { id: `blk-${Date.now()}-1`, kind: 'trap' as const, text: t('Bẫy lặp từ / từ đồng âm cần tránh') },
                { id: `blk-${Date.now()}-2`, kind: 'tip' as const, text: t('Nghe kỹ từ để hỏi ở 2 giây đầu.') },
                { id: `blk-${Date.now()}-3`, kind: 'example' as const, text: 'Where did you put the quarterly report?' },
              ],
              body: '',
            };
            void createNoteWithDoc('video', listeningTpl);
          }}
          onDeleteAudioSet={(id) => void deleteNote(id)}
          onSelectNote={(id) => {
            setTab('notes');
            selectNote(id);
          }}
        />
      )}

      {reviewState.open && written.length > 0 && (
        <FlashcardReviewModal
          notes={written}
          initialIndex={reviewState.initialIndex}
          onToggleMastered={handleToggleMastered}
          onClose={() => setReviewState({ open: false, initialIndex: 0 })}
        />
      )}

      {question && <ConfirmDialog {...question} onClose={() => setQuestion(null)} />}
    </div>
  );
}
