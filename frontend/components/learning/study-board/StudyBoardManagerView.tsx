"use client";

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  LayoutTemplate,
  Trash2,
  ArrowRight,
  Loader2,
  PenTool,
  Brain,
  Shapes,
  Sparkles,
  RefreshCw,
  X,
  Upload,
} from 'lucide-react';
import { studyBoardsApi } from '@/lib/studyBoardsApi';
import { isTemplateKey, templateStorageKey } from '@/lib/studyBoardTemplates';
import { BOARD_FILE_EXTENSION, BoardFileError, readBoardFile } from './boardFile';

interface StudyBoardSummary {
  id: string;
  name: string;
  updatedAt: string;
}

interface BoardTemplate {
  name: string;
  desc: string;
  tag: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    name: 'Sơ đồ tư duy Từ vựng',
    desc: 'Nhóm từ theo chủ đề, đồng nghĩa – trái nghĩa bằng sơ đồ nhánh',
    tag: 'Mindmap',
    accent: 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20',
    icon: Brain,
  },
  {
    name: 'Bảng luyện viết tay',
    desc: 'Tập viết chữ Hán, Kanji, Hangul hoặc luyện viết cấu trúc câu',
    tag: 'Handwriting',
    accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
    icon: PenTool,
  },
  {
    name: 'Sơ đồ Ngữ pháp trực quan',
    desc: 'Vẽ dòng thời gian các thì, mệnh đề và công thức trọng tâm',
    tag: 'Grammar',
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    icon: Shapes,
  },
  {
    name: 'Bảng ghi nhớ tự do',
    desc: 'Không gian trắng vô hạn để phác thảo ý tưởng và dán ghi chú',
    tag: 'Blank',
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
    icon: Sparkles,
  },
];

export function StudyBoardManagerView({
  onOpenBoard,
}: {
  onOpenBoard: (boardId: string) => void;
}) {
  const [boards, setBoards] = useState<StudyBoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
  const [boardToDelete, setBoardToDelete] = useState<StudyBoardSummary | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadFailed(false);
    studyBoardsApi
      .getBoards()
      .then((res) => {
        if (active) setBoards(res);
      })
      .catch((err) => {
        console.error(err);
        if (active) setLoadFailed(true); // an outage is not an empty account
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!showCreateModal && !boardToDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
        setBoardToDelete(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCreateModal, boardToDelete]);

  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  /** A board file becomes a new board; the ones already there are never written over. */
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file can be picked again
    if (!file || importing) return;
    setImporting(true);
    setNotice(null);
    try {
      const { name, document } = await readBoardFile(file);
      const board = await studyBoardsApi.createBoard(name);
      try {
        await studyBoardsApi.updateBoardData(board.id, document, board.version);
      } catch (err) {
        await studyBoardsApi.deleteBoard(board.id).catch(() => {}); // no empty board left behind
        throw err;
      }
      onOpenBoard(board.id);
    } catch (err) {
      console.error(err);
      setNotice(err instanceof BoardFileError ? err.message : 'Không nhập được bảng. Hãy thử lại.');
    } finally {
      setImporting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardName.trim() || isCreating) return;
    setIsCreating(true);
    try {
      const res = await studyBoardsApi.createBoard(newBoardName.trim());
      setBoards((prev) => [res, ...prev]);
      setShowCreateModal(false);
      setNewBoardName('');
      onOpenBoard(res.id);
    } catch (err) {
      console.error(err);
      setNotice('Không tạo được bảng. Hãy thử lại.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleQuickCreateTemplate = async (tpl: BoardTemplate) => {
    if (creatingTemplate) return;
    setCreatingTemplate(tpl.name);
    try {
      const res = await studyBoardsApi.createBoard(tpl.name);
      setBoards((prev) => [res, ...prev]);
      const key = tpl.tag.toLowerCase();
      // the board fills itself with this template the first time it opens
      if (isTemplateKey(key)) sessionStorage.setItem(templateStorageKey(res.id), key);
      onOpenBoard(res.id);
    } catch (err) {
      console.error(err);
      setNotice('Không tạo được bảng. Hãy thử lại.');
    } finally {
      setCreatingTemplate(null);
    }
  };

  const confirmDeleteBoard = async () => {
    if (!boardToDelete) return;
    const id = boardToDelete.id;
    setBoardToDelete(null);
    try {
      await studyBoardsApi.deleteBoard(id);
      setBoards((prev) => prev.filter((b) => b.id !== id));
      // a board that is open in this tab's memory must not be reopened after a reload
      if (sessionStorage.getItem('activeBoardId') === id) sessionStorage.removeItem('activeBoardId');
    } catch (err) {
      console.error(err);
      setNotice('Không xóa được bảng. Bảng vẫn còn nguyên.');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <Loader2 className="animate-spin w-8 h-8 text-violet-500" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div role="alert" className="mx-auto w-full max-w-md space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-8 text-center">
        <h2 className="text-lg font-black text-[var(--text-primary)]">Không tải được danh sách bảng</h2>
        <p className="text-sm text-[var(--text-secondary)]">Các bảng của bạn không bị mất, chỉ là chưa kết nối được tới máy chủ.</p>
        <button type="button" onClick={() => { setLoading(true); setAttempt((n) => n + 1); }} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col space-y-6 animate-fade-up pb-10">
      {notice && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-600 dark:text-rose-300">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Đóng thông báo" className="cursor-pointer rounded-lg p-1 hover:bg-rose-500/10"><X className="h-4 w-4" /></button>
        </div>
      )}
      {/* ================= STUDIO HEADER WITH DOT-GRID ACCENT ================= */}
      <div
        className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-5 md:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden"
        style={{
          backgroundImage: 'radial-gradient(rgba(139,92,246,0.14) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="flex items-center gap-3.5 bg-[var(--bg-card)]/90 backdrop-blur-xs pr-3 py-1 rounded-2xl">
          <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-500/25 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-[var(--text-primary)] tracking-tight">
                Bảng học từ (Canvas)
              </h1>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 tabular-nums">
                {boards.length} bảng
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
              Vẽ sơ đồ tư duy, luyện viết tay và hệ thống hóa từ vựng bằng hình ảnh.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
        <input ref={fileInput} type="file" accept={BOARD_FILE_EXTENSION} onChange={(e) => void handleImport(e)} data-testid="board-file" className="hidden" />
        <button
          type="button"
          disabled={importing}
          onClick={() => fileInput.current?.click()}
          title={`Mở file bảng ${BOARD_FILE_EXTENSION} thành một bảng mới`}
          className="px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          Nhập file
        </button>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Bảng mới
        </button>
        </div>
      </div>

      {/* ================= BOARDS GRID OR VISUAL STUDIO TEMPLATES ================= */}
      {boards.length === 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Chọn 1 mẫu bảng để mở khóa ngay
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Bấm vào bất kỳ mẫu nào dưới đây để tạo bảng và bắt đầu vẽ ngay lập tức.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {BOARD_TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              const isBusy = creatingTemplate === tpl.name;
              return (
                <button
                  key={tpl.name}
                  type="button"
                  disabled={Boolean(creatingTemplate)}
                  onClick={() => void handleQuickCreateTemplate(tpl)}
                  className="group bg-[var(--bg-card)] border border-[var(--border)] hover:border-violet-400 rounded-2xl overflow-hidden text-left shadow-xs hover:shadow-lg transition-all flex flex-col cursor-pointer disabled:opacity-60"
                >
                  {/* Dot-grid canvas preview thumbnail */}
                  <div
                    className="h-28 w-full bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-center relative"
                    style={{
                      backgroundImage:
                        'radial-gradient(rgba(100,116,139,0.25) 1px, transparent 1px)',
                      backgroundSize: '14px 14px',
                    }}
                  >
                    <span className={`p-3.5 rounded-2xl border ${tpl.accent} shadow-xs group-hover:scale-110 transition-transform`}>
                      {isBusy ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <Icon className="w-6 h-6" />
                      )}
                    </span>
                    <span className="absolute top-2.5 left-2.5 text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-secondary)]">
                      {tpl.tag}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-sm sm:text-base text-[var(--text-primary)] group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                        {tpl.desc}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-violet-600 dark:text-violet-400 pt-2 border-t border-[var(--border)]">
                      <span>{isBusy ? 'Đang khởi tạo...' : 'Mở bảng ngay'}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {boards.map((board) => (
            <div
              key={board.id}
              onClick={() => onOpenBoard(board.id)}
              className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden hover:border-violet-400 cursor-pointer group transition-all hover:shadow-lg flex flex-col"
            >
              {/* Dot-grid canvas preview header */}
              <div
                className="h-24 bg-[var(--bg-subtle)] border-b border-[var(--border)] p-3 flex items-start justify-between"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)',
                  backgroundSize: '14px 14px',
                }}
              >
                <div className="p-2.5 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl shadow-xs">
                  <LayoutTemplate className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setBoardToDelete(board);
                  }}
                  aria-label="Xóa bảng"
                  className="p-2 bg-[var(--bg-card)]/90 border border-[var(--border)] text-[var(--text-secondary)] hover:text-rose-500 rounded-xl opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-base text-[var(--text-primary)] line-clamp-1">
                    {board.name}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Cập nhật: {new Date(board.updatedAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center text-xs font-bold text-violet-600 dark:text-violet-400 gap-1 group-hover:gap-2 transition-all">
                  Mở bảng vẽ <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Board Modal */}
      {showCreateModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tạo bảng học từ mới"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          >
            <div
              className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black text-[var(--text-primary)]">
                    Tạo bảng học từ mới
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                    Đặt tên gợi nhớ để dễ quản lý các sơ đồ từ vựng.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-5">
                <input
                  type="text"
                  autoFocus
                  placeholder="Ví dụ: Sơ đồ từ vựng Business..."
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  className="w-full px-4 py-3 bg-[var(--bg-subtle)] border border-[var(--border)] focus:border-violet-500 rounded-xl text-sm text-[var(--text-primary)] font-medium outline-none transition-all"
                />

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-all cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={!newBoardName.trim() || isCreating}
                    className="px-5 py-2.5 rounded-xl text-sm font-bold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-all shadow-sm cursor-pointer"
                  >
                    {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Tạo & Mở bảng'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Delete Board Confirmation Modal */}
      {boardToDelete &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xóa bảng học từ"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setBoardToDelete(null)}
          >
            <div
              className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-black text-[var(--text-primary)]">Xóa bảng này?</h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Toàn bộ nội dung vẽ trên bảng <strong>{boardToDelete.name}</strong> sẽ bị xóa vĩnh viễn.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBoardToDelete(null)}
                  className="px-4 py-2 rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDeleteBoard()}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                >
                  Xóa bảng
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
