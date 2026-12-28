"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Trash2,
  Loader2,
  PenTool,
  RefreshCw,
  X,
  Upload,
  MoreVertical,
  Pencil,
  Copy,
  Search,
} from 'lucide-react';
import { studyBoardsApi } from '@/lib/studyBoardsApi';
import { isTemplateKey, templateStorageKey } from '@/lib/studyBoardTemplates';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/lib/authContext';
import { UI_LOCALE, type Vars } from '@/lib/i18n';
import { useT } from '@/lib/i18n/useT';
import { BOARD_FILE_EXTENSION, BoardFileError, readBoardFile } from './boardFile';

interface StudyBoardSummary {
  id: string;
  name: string;
  updatedAt: string;
  noteCount?: number;
  thumbnailUrl?: string | null;
  thumbnail?: string | null;
  previewUrl?: string | null;
}

type BoardSort = 'recent' | 'az';

interface QuickTemplate {
  id: 'empty' | 'mindmap' | 'compare' | 'sticky';
  name: string;
  templateKey: string | null;
}

const QUICK_TEMPLATES: QuickTemplate[] = [
  { id: 'empty', name: 'Bảng trắng trống', templateKey: null },
  { id: 'mindmap', name: 'Sơ đồ tư duy từ vựng', templateKey: 'mindmap' },
  { id: 'compare', name: 'So sánh cặp từ dễ nhầm', templateKey: 'grammar' },
  { id: 'sticky', name: 'Bảng ghi chú Sticky', templateKey: 'blank' },
];

const dotPaperStyle: React.CSSProperties = {
  backgroundColor: '#FCFCFD',
  backgroundImage: 'radial-gradient(#D4D4D8 1px, transparent 1px)',
  backgroundSize: '16px 16px',
};

function formatRelativeBoardTime(
  iso: string,
  t: (key: string, vars?: Vars) => string,
  locale: string,
): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return t('Vừa xong');
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t('{n} phút trước', { n: diffMin });
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return t('{n} giờ trước', { n: diffHour });
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return t('{n} ngày trước', { n: diffDay });
  return new Date(ts).toLocaleDateString(locale);
}

function TemplatePreviewSvg({ id }: { id: QuickTemplate['id'] }) {
  if (id === 'empty') {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-400 shadow-xs">
          <Plus className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    );
  }
  if (id === 'mindmap') {
    return (
      <svg viewBox="0 0 180 86" className="h-full w-full" aria-hidden="true">
        <path d="M90 43 L38 22 M90 43 L142 22 M90 43 L38 64 M90 43 L142 64" stroke="#D4D4D8" strokeWidth="1.5" />
        <rect x="65" y="31" width="50" height="24" rx="7" fill="#FFF1F2" stroke="#FDA4AF" strokeWidth="1.2" />
        <rect x="16" y="13" width="40" height="17" rx="5" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.2" />
        <rect x="124" y="13" width="40" height="17" rx="5" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.2" />
        <rect x="16" y="56" width="40" height="17" rx="5" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.2" />
        <rect x="124" y="56" width="40" height="17" rx="5" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'compare') {
    return (
      <svg viewBox="0 0 180 86" className="h-full w-full" aria-hidden="true">
        <rect x="20" y="15" width="64" height="56" rx="8" fill="#FEF9C3" stroke="#FDE047" strokeWidth="1.2" />
        <line x1="30" y1="29" x2="72" y2="29" stroke="#CA8A04" strokeWidth="2" strokeLinecap="round" />
        <line x1="30" y1="41" x2="66" y2="41" stroke="#EAB308" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <line x1="30" y1="51" x2="60" y2="51" stroke="#EAB308" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <rect x="96" y="15" width="64" height="56" rx="8" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="1.2" />
        <line x1="106" y1="29" x2="148" y2="29" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" />
        <line x1="106" y1="41" x2="142" y2="41" stroke="#0EA5E9" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <line x1="106" y1="51" x2="136" y2="51" stroke="#0EA5E9" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 86" className="h-full w-full" aria-hidden="true">
      <rect x="18" y="20" width="42" height="44" rx="6" fill="#FEF3C7" stroke="#FCD34D" strokeWidth="1.2" transform="rotate(-3 39 42)" />
      <rect x="69" y="18" width="42" height="44" rx="6" fill="#FCE7F3" stroke="#F9A8D4" strokeWidth="1.2" />
      <rect x="120" y="22" width="42" height="44" rx="6" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="1.2" transform="rotate(3 141 44)" />
    </svg>
  );
}

export function StudyBoardManagerView({
  onOpenBoard,
}: {
  onOpenBoard: (boardId: string) => void;
}) {
  const t = useT();
  const { currentLanguage } = useAuth();
  const [boards, setBoards] = useState<StudyBoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BoardSort>('recent');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
  const [boardToDelete, setBoardToDelete] = useState<StudyBoardSummary | null>(null);
  const [boardToRename, setBoardToRename] = useState<StudyBoardSummary | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [menuBoardId, setMenuBoardId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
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
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!showCreateModal && !boardToDelete && !boardToRename && !menuBoardId) return;
    const onOutside = () => setMenuBoardId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
        setBoardToDelete(null);
        setBoardToRename(null);
        setMenuBoardId(null);
      }
    };
    window.addEventListener('click', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [showCreateModal, boardToDelete, boardToRename, menuBoardId]);

  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importing) return;
    setImporting(true);
    setNotice(null);
    try {
      const { name, document } = await readBoardFile(file);
      const board = await studyBoardsApi.createBoard(name);
      try {
        await studyBoardsApi.updateBoardData(board.id, document, board.version);
      } catch (err) {
        await studyBoardsApi.deleteBoard(board.id).catch(() => {});
        throw err;
      }
      onOpenBoard(board.id);
    } catch (err) {
      console.error(err);
      setNotice(err instanceof BoardFileError ? err.message : t('Không nhập được bảng. Hãy thử lại.'));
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
      setNotice(t('Không tạo được bảng. Hãy thử lại.'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleQuickCreateTemplate = async (tpl: QuickTemplate) => {
    if (creatingTemplate) return;
    setCreatingTemplate(tpl.id);
    try {
      const res = await studyBoardsApi.createBoard(t(tpl.name));
      setBoards((prev) => [res, ...prev]);
      if (tpl.templateKey && isTemplateKey(tpl.templateKey)) {
        sessionStorage.setItem(templateStorageKey(res.id), tpl.templateKey);
      }
      onOpenBoard(res.id);
    } catch (err) {
      console.error(err);
      setNotice(t('Không tạo được bảng. Hãy thử lại.'));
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
      if (sessionStorage.getItem('activeBoardId') === id) sessionStorage.removeItem('activeBoardId');
    } catch (err) {
      console.error(err);
      setNotice(t('Không xóa được bảng. Bảng vẫn còn nguyên.'));
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardToRename || !renameValue.trim() || isRenaming) return;
    setIsRenaming(true);
    setNotice(null);
    try {
      const nextName = renameValue.trim();
      await studyBoardsApi.renameBoard(boardToRename.id, nextName);
      setBoards((prev) =>
        prev.map((b) =>
          b.id === boardToRename.id ? { ...b, name: nextName, updatedAt: new Date().toISOString() } : b,
        ),
      );
      setBoardToRename(null);
    } catch (err) {
      console.error(err);
      setNotice(t('Không đổi được tên bảng. Hãy thử lại.'));
    } finally {
      setIsRenaming(false);
    }
  };

  const handleDuplicateBoard = async (board: StudyBoardSummary) => {
    if (duplicatingId) return;
    setDuplicatingId(board.id);
    setNotice(null);
    try {
      const full = await studyBoardsApi.getBoard(board.id);
      const created = await studyBoardsApi.createBoard(`${board.name} (${t('Bản sao')})`);
      if (full.data) {
        await studyBoardsApi.updateBoardData(created.id, full.data, created.version);
      }
      setBoards((prev) => [created, ...prev]);
    } catch (err) {
      console.error(err);
      setNotice(t('Không nhân bản được bảng. Hãy thử lại.'));
    } finally {
      setDuplicatingId(null);
    }
  };

  const visibleBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q ? boards.filter((b) => b.name.toLowerCase().includes(q)) : boards;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name, 'vi');
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [boards, searchQuery, sortBy]);

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAFAFA]">
        <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#FAFAFA] p-6">
        <div role="alert" className="w-full max-w-md space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-bold text-zinc-900">{t('Không tải được danh sách bảng')}</h2>
          <p className="text-sm text-zinc-500">{t('Các bảng của bạn không bị mất, chỉ là chưa kết nối được tới máy chủ.')}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setAttempt((n) => n + 1);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> {t('Thử lại')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-2.5rem)] w-full overflow-hidden rounded-3xl border border-zinc-200/70 bg-[#FAFAFA] pb-10 shadow-xs [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1">
      {/* 1. Compact Single-Line Header */}
      <header className="border-b border-zinc-200/60 bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate text-[20px] font-bold tracking-tight text-zinc-900">
              {t('Bảng học từ')}
            </h1>
            <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-zinc-600">
              {t('{n} bảng', { n: boards.length })}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="relative hidden w-56 sm:block md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Tìm tên bảng vẽ...')}
                aria-label={t('Tìm tên bảng vẽ...')}
                className="h-9 w-full rounded-xl border border-transparent bg-zinc-100/80 pl-9 pr-8 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100 sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('Xóa tìm kiếm')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-0.5 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <input
              ref={fileInput}
              type="file"
              accept={BOARD_FILE_EXTENSION}
              onChange={(e) => void handleImport(e)}
              data-testid="board-file"
              className="hidden"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInput.current?.click()}
              title={t('Mở file bảng {ext} thành một bảng mới', { ext: BOARD_FILE_EXTENSION })}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 sm:text-sm"
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-zinc-500" />}
              <span>{t('Nhập file')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-7 px-5 pt-6 sm:px-8">
        {notice && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label={t('Đóng thông báo')} className="cursor-pointer rounded-lg p-1 hover:bg-rose-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Mobile Search */}
        <div className="relative sm:hidden">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Tìm tên bảng vẽ...')}
            aria-label={t('Tìm tên bảng vẽ')}
            className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-100"
          />
        </div>

        {/* 2. Quick Start Template Strip */}
        <section aria-label={t('Bắt đầu nhanh từ mẫu')} className="space-y-3">
          <h2 className="text-[13px] font-bold uppercase tracking-wider text-zinc-400">
            {t('Bắt đầu nhanh từ mẫu')}
          </h2>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {QUICK_TEMPLATES.map((tpl) => {
              const isBusy = creatingTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={Boolean(creatingTemplate)}
                  onClick={() => void handleQuickCreateTemplate(tpl)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-sm disabled:opacity-60"
                >
                  <div className="relative h-24 w-full border-b border-zinc-100" style={dotPaperStyle}>
                    {isBusy ? (
                      <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-rose-600" />
                      </div>
                    ) : (
                      <TemplatePreviewSvg id={tpl.id} />
                    )}
                  </div>
                  <div className="px-3.5 py-2.5">
                    <p className="truncate text-xs font-bold text-zinc-800 transition-colors group-hover:text-rose-600 sm:text-sm">
                      {t(tpl.name)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. My Boards 3-Column Grid */}
        <section aria-label={t('Bảng của tôi')} className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-zinc-900 sm:text-lg">{t('Bảng của tôi')}</h2>
            <Select
              value={sortBy}
              onChange={(val) => setSortBy(val as BoardSort)}
              options={[
                { value: 'recent', label: t('Mới cập nhật') },
                { value: 'az', label: t('Tên A–Z') },
              ]}
              ariaLabel={t('Sắp xếp bảng')}
              variant="filter"
              className="w-44 shrink-0 [&>button]:!h-9 [&>button]:!rounded-xl [&>button]:!border [&>button]:!border-zinc-200 [&>button]:!bg-white [&>button]:!text-xs [&>button]:!text-zinc-700 sm:[&>button]:!text-sm"
            />
          </div>

          {searchQuery.trim() !== '' && visibleBoards.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
                <Search className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-bold text-zinc-900">{t('Không tìm thấy bảng vẽ phù hợp')}</p>
                <p className="text-xs text-zinc-500">
                  {t('Không có bảng vẽ nào khớp với "{query}".', { query: searchQuery.trim() })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700"
              >
                {t('Xóa tìm kiếm')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleBoards.map((board) => {
                const preview = board.thumbnailUrl || board.thumbnail || board.previewUrl;
                const menuOpen = menuBoardId === board.id;
                const fullDate = new Date(board.updatedAt).toLocaleString(UI_LOCALE[currentLanguage]);

                return (
                  <div
                    key={board.id}
                    className={`group relative flex h-full min-h-[234px] flex-col rounded-2xl border border-zinc-200/80 bg-white shadow-sm transition-all hover:border-rose-300 hover:shadow-md ${
                      menuOpen ? 'z-20' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBoard(board.id)}
                      aria-label={t('Mở bảng {name}', { name: board.name })}
                      className="absolute inset-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    />

                    {/* Top Dot-Paper Thumbnail */}
                    <div className="pointer-events-none relative h-40 overflow-hidden rounded-t-2xl border-b border-zinc-100" style={dotPaperStyle}>
                      {preview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={preview} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-500/80">
                          <PenTool className="h-5 w-5" aria-hidden="true" />
                          <span className="text-xs font-medium">{t('Bảng trống')}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Info + Menu */}
                    <div className="flex flex-1 items-center justify-between gap-2 p-4">
                      <div className="pointer-events-none min-w-0">
                        <h3 className="truncate text-sm font-bold text-zinc-900 transition-colors group-hover:text-rose-600 sm:text-[15px]">
                          {board.name}
                        </h3>
                        <p title={fullDate} className="mt-1 text-xs text-zinc-500">
                          {t('Cập nhật {date}', {
                            date: formatRelativeBoardTime(board.updatedAt, t, UI_LOCALE[currentLanguage]),
                          })}
                          {typeof board.noteCount === 'number' ? ` · ${t('{n} note', { n: board.noteCount })}` : ''}
                        </p>
                      </div>

                      <div className="relative z-10 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuBoardId(menuOpen ? null : board.id);
                          }}
                          aria-label={t('Tùy chọn bảng')}
                          title={t('Tùy chọn bảng')}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {menuOpen && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute bottom-9 right-0 z-30 w-40 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              disabled={duplicatingId === board.id}
                              onClick={() => {
                                setMenuBoardId(null);
                                void handleDuplicateBoard(board);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                            >
                              <Copy className="h-3.5 w-3.5 text-zinc-500" /> {t('Nhân bản')}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuBoardId(null);
                                setRenameValue(board.name);
                                setBoardToRename(board);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              <Pencil className="h-3.5 w-3.5 text-zinc-500" /> {t('Đổi tên')}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuBoardId(null);
                                setBoardToDelete(board);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> {t('Xóa')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Dashed Create Board Tile */}
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                aria-label={t('Tạo bảng mới')}
                className="group flex h-full min-h-[234px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-300 bg-[#FCFCFC] p-5 text-center transition-colors hover:border-rose-300 hover:bg-rose-50/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 transition-colors group-hover:bg-rose-50 group-hover:text-rose-600">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-zinc-700 group-hover:text-rose-600">
                  {t('+ Tạo bảng mới')}
                </span>
                <span className="text-xs text-zinc-400">
                  {t('Không gian vẽ tự do & sơ đồ tư duy')}
                </span>
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Create Board Modal */}
      {showCreateModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Tạo bảng học từ mới')}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          >
            <div
              className="w-full max-w-md space-y-5 overflow-hidden rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900">{t('Tạo bảng học từ mới')}</h2>
                  <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
                    {t('Đặt tên gợi nhớ để dễ quản lý các sơ đồ từ vựng.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="cursor-pointer rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateSubmit} className="space-y-5">
                <input
                  type="text"
                  autoFocus
                  placeholder={t('Ví dụ: Sơ đồ từ vựng Business...')}
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-900 outline-none focus:border-rose-500 focus:bg-white"
                />
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-100"
                  >
                    {t('Hủy bỏ')}
                  </button>
                  <button
                    type="submit"
                    disabled={!newBoardName.trim() || isCreating}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : t('Tạo & Mở bảng')}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Rename Board Modal */}
      {boardToRename &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Đổi tên bảng')}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            onClick={() => setBoardToRename(null)}
          >
            <div
              className="w-full max-w-md space-y-5 overflow-hidden rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-zinc-900">{t('Đổi tên bảng')}</h2>
                  <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
                    {t('Nhập tên mới cho bảng học từ của bạn.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBoardToRename(null)}
                  className="cursor-pointer rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleRenameSubmit} className="space-y-5">
                <input
                  type="text"
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-900 outline-none focus:border-rose-500 focus:bg-white"
                />
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setBoardToRename(null)}
                    className="cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-100"
                  >
                    {t('Hủy')}
                  </button>
                  <button
                    type="submit"
                    disabled={!renameValue.trim() || isRenaming}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRenaming ? <Loader2 className="h-4 w-4 animate-spin" /> : t('Lưu tên')}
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
            aria-label={t('Xóa bảng học từ')}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            onClick={() => setBoardToDelete(null)}
          >
            <div
              className="w-full max-w-sm space-y-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold text-zinc-900">{t('Xóa bảng này?')}</h3>
              <p className="text-sm text-zinc-600">
                {t('Toàn bộ nội dung vẽ trên bảng {name} sẽ bị xóa vĩnh viễn.', { name: boardToDelete.name })}
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBoardToDelete(null)}
                  className="cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-zinc-600 hover:bg-zinc-100"
                >
                  {t('Hủy')}
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDeleteBoard()}
                  className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
                >
                  {t('Xóa bảng')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
