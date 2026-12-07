"use client";

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  FileSpreadsheet,
  FolderOpen,
  FolderPlus,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { VocabularyFolder } from '@/lib/myVocabApi';
import { Select } from '@/components/ui/Select';
import { EmptyState, Skeleton } from '../hub/primitives';

export type FolderSort = 'recent' | 'az' | 'count';

interface StarterPack {
  name: string;
  description: string;
  color: string;
  tag: string;
  target: string;
}

const STARTER_PACKS: StarterPack[] = [
  {
    name: 'TOEIC 600+ Cốt lõi',
    description: 'Từ vựng nền tảng thường gặp trong đề thi TOEIC',
    color: '#4f46e5',
    tag: 'TOEIC',
    target: 'Mục tiêu 600+',
  },
  {
    name: 'Giao tiếp Công sở',
    description: 'Email, họp hành, thuyết trình và đàm phán',
    color: '#0284c7',
    tag: 'Work',
    target: 'Thực chiến',
  },
  {
    name: 'IELTS Academic Band 7+',
    description: 'Từ học thuật, viết luận Task 2 và đọc hiểu',
    color: '#059669',
    tag: 'IELTS',
    target: 'Band 7.0+',
  },
  {
    name: 'Phản xạ Hằng ngày',
    description: 'Cụm động từ, thành ngữ và hội thoại tự nhiên',
    color: '#d97706',
    tag: 'Daily',
    target: 'Giao tiếp',
  },
];

interface FolderListProps {
  languageName: string;
  languageFlag: string;
  isLoaded: boolean;
  folders: VocabularyFolder[];
  /** `folders` after search and sorting. */
  visibleFolders: VocabularyFolder[];
  totalWords: number;
  unassignedCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  sortBy: FolderSort;
  onSortChange: (value: FolderSort) => void;
  onSelect: (target: number | 'all' | 'unassigned') => void;
  onCreate: () => void;
  onEdit: (folder: VocabularyFolder, mode: 'edit' | 'delete') => void;
  onImportExcel?: () => void;
  onStudy: () => void;
  /** Set when the folders could not be loaded, which is not the same as having none. */
  loadError: boolean;
  onRetry: () => void;
  /** The ready-made folder ideas are about English. */
  showStarterPacks: boolean;
  onQuickCreateFolder?: (pack: { name: string; description: string; color: string }) => Promise<void>;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const card = 'rounded-[20px] border border-[var(--border)] bg-[var(--bg-card)]';

function SummaryTile({
  icon: Icon,
  tone,
  title,
  detail,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center gap-4 ${card} p-4 text-left transition-colors hover:border-emerald-400 cursor-pointer ${focusRing}`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-[var(--text-primary)]">{title}</span>
        <span className="block truncate text-sm text-[var(--text-secondary)]">{detail}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

export function FolderList({
  languageName,
  isLoaded,
  folders,
  visibleFolders,
  totalWords,
  unassignedCount,
  query,
  onQueryChange,
  sortBy,
  onSortChange,
  onSelect,
  onCreate,
  onEdit,
  onImportExcel,
  onQuickCreateFolder,
  onStudy,
  loadError,
  onRetry,
  showStarterPacks,
}: FolderListProps) {
  const [menuFolderId, setMenuFolderId] = useState<number | null>(null);
  const [creatingPack, setCreatingPack] = useState<string | null>(null);
  const searching = query.trim() !== '';
  const largest = Math.max(1, ...folders.map((f) => f.wordCount));

  useEffect(() => {
    if (menuFolderId === null) return;
    const close = () => setMenuFolderId(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuFolderId]);

  const handlePackClick = async (pack: StarterPack) => {
    if (!onQuickCreateFolder || creatingPack) return;
    setCreatingPack(pack.name);
    try {
      await onQuickCreateFolder({
        name: pack.name,
        description: pack.description,
        color: pack.color,
      });
    } finally {
      setCreatingPack(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up pb-10">
      {/* ================= EDITORIAL VOCABULARY LIBRARY HEADER ================= */}
      <header className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-5 md:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BookMarked className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
              Từ vựng của tôi
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Hiện có <strong className="text-[var(--text-primary)]">{totalWords} từ</strong> trong{' '}
              <strong className="text-[var(--text-primary)]">{folders.length} thư mục</strong> — tích lũy 10 từ mỗi ngày để bứt phá vốn từ.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onImportExcel && (
            <button
              type="button"
              onClick={onImportExcel}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-muted)] px-3.5 text-xs sm:text-sm font-bold text-[var(--text-primary)] transition-colors cursor-pointer ${focusRing}`}
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Nhập Excel
            </button>
          )}
          {totalWords > 0 && (
            <button
              type="button"
              onClick={onStudy}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-600 px-4 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer ${focusRing}`}
            >
              <Target className="h-4 w-4" />
              Học từ vựng
            </button>
          )}
          <button
            type="button"
            onClick={onCreate}
            className={`inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors cursor-pointer ${focusRing}`}
          >
            <FolderPlus className="h-4 w-4" />
            Tạo thư mục
          </button>
        </div>
      </header>

      {/* Unassigned words banner (only if there are unassigned words) */}
      {unassignedCount > 0 && (
        <section aria-label="Xem theo nhóm">
          <SummaryTile
            icon={FolderOpen}
            tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
            title="Chưa phân loại"
            detail={`${unassignedCount} từ chưa xếp vào thư mục`}
            onClick={() => onSelect('unassigned')}
          />
        </section>
      )}

      {/* Folders */}
      <section aria-label="Thư mục" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Bộ sưu tập thư mục{' '}
            <span className="font-medium text-[var(--text-muted)]">
              ({searching ? `${visibleFolders.length}/${folders.length}` : folders.length})
            </span>
          </h2>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Tìm theo tên thư mục..."
                aria-label="Tìm theo tên thư mục"
                className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Xóa tìm kiếm"
                  className={`absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select
              value={sortBy}
              onChange={(val) => onSortChange(val as FolderSort)}
              options={[
                { value: 'recent', label: 'Cập nhật gần nhất' },
                { value: 'az', label: 'Tên A–Z' },
                { value: 'count', label: 'Số từ (nhiều nhất)' },
              ]}
              ariaLabel="Sắp xếp thư mục"
              variant="filter"
              className="w-full sm:w-56"
            />
          </div>
        </div>

        {!isLoaded ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Đang tải thư mục">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-32 w-full rounded-[20px]" />
            ))}
          </div>
        ) : loadError ? (
          <div role="alert" className={`${card} flex flex-col items-center gap-3 p-8 text-center`}>
            <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được thư mục của bạn. Kiểm tra mạng rồi thử lại.</p>
            <button type="button" onClick={onRetry} className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700 ${focusRing}`}>
              <RefreshCw className="h-4 w-4" /> Thử lại
            </button>
          </div>
        ) : folders.length === 0 && !showStarterPacks ? (
          <EmptyState
            icon={<FolderPlus className="h-5 w-5" />}
            title="Chưa có thư mục nào"
            description={`Tạo thư mục đầu tiên cho ${languageName}, hoặc nhập danh sách từ file Excel.`}
          />
        ) : folders.length === 0 ? (
          /* 4 Vertical Book-Spine Starter Deck Cards */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                Chưa có thư mục nào. Chọn một chủ đề để tạo thư mục trống rồi thêm từ của bạn vào:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {STARTER_PACKS.map((pack) => {
                const isBusy = creatingPack === pack.name;
                return (
                  <button
                    key={pack.name}
                    type="button"
                    disabled={!onQuickCreateFolder || Boolean(creatingPack)}
                    onClick={() => void handlePackClick(pack)}
                    className="group relative bg-[var(--bg-card)] border border-[var(--border)] hover:border-transparent rounded-2xl p-5 text-left shadow-sm hover:shadow-lg transition-all flex flex-col justify-between min-h-[175px] overflow-hidden cursor-pointer disabled:opacity-60"
                  >
                    {/* Top colored book-cover bar */}
                    <div
                      className="absolute top-0 left-0 right-0 h-1.5"
                      style={{ backgroundColor: pack.color }}
                    />

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md text-white tracking-wider"
                          style={{ backgroundColor: pack.color }}
                        >
                          {pack.tag}
                        </span>
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          {pack.target}
                        </span>
                      </div>
                      <h3 className="font-black text-base text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {pack.name}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                        {pack.description}
                      </p>
                    </div>

                    <div className="pt-4 mt-3 border-t border-[var(--border)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                      <span>{isBusy ? 'Đang tạo...' : 'Tạo thư mục này'}</span>
                      <span className="w-7 h-7 rounded-lg bg-[var(--bg-subtle)] group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center transition-colors">
                        {isBusy ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : visibleFolders.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="Không tìm thấy thư mục nào"
            description={`Không có thư mục nào khớp với "${query}".`}
            action={
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className={`inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-700 ${focusRing}`}
              >
                Xóa tìm kiếm
              </button>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleFolders.map((folder) => {
              const menuOpen = menuFolderId === folder.id;
              return (
                <li key={folder.id} className={`group relative ${card} transition-colors hover:border-emerald-400`}>
                  <button
                    type="button"
                    onClick={() => onSelect(folder.id)}
                    className={`absolute inset-0 rounded-[20px] ${focusRing}`}
                  >
                    <span className="sr-only">
                      Mở thư mục {folder.name}, {folder.wordCount} từ
                    </span>
                  </button>

                  <div className="pointer-events-none flex h-full gap-4 p-4 pl-5">
                    <span
                      aria-hidden="true"
                      className="w-1.5 shrink-0 self-stretch rounded-full"
                      style={{ backgroundColor: folder.color || '#10b981' }}
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="line-clamp-2 break-words pr-8 text-base font-bold leading-snug text-[var(--text-primary)]">
                        {folder.name}
                      </h3>
                      {folder.description && (
                        <p className="mt-0.5 line-clamp-1 text-sm text-[var(--text-secondary)]">
                          {folder.description}
                        </p>
                      )}
                      <div className="mt-auto pt-4">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-extrabold leading-none text-[var(--text-primary)]">
                            {folder.wordCount}
                          </span>
                          <span className="text-sm text-[var(--text-muted)]">từ</span>
                        </div>
                        <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (folder.wordCount / largest) * 100)}%`,
                              backgroundColor: folder.color || '#10b981',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="absolute right-2 top-2 z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuFolderId(menuOpen ? null : folder.id);
                      }}
                      aria-label={`Tùy chọn thư mục ${folder.name}`}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {menuOpen && (
                      <div
                        role="menu"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-10 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-card)] py-1 shadow-lg animate-scale-in"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuFolderId(null);
                            onEdit(folder, 'edit');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Pencil className="h-4 w-4" /> Đổi tên
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuFolderId(null);
                            onEdit(folder, 'delete');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" /> Xóa thư mục
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
