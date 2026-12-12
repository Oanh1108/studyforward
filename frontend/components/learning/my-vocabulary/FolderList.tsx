"use client";

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileSpreadsheet,
  FolderPlus,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { VocabularyFolder } from '@/lib/myVocabApi';
import { Select } from '@/components/ui/Select';
import { EmptyState, Skeleton } from '../hub/primitives';
import { VocabEmptyBookIllustration } from './VocabIllustrations';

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
    name: 'TOEIC 750+ Nâng cao',
    description: 'Từ vựng TOEIC nâng cao thường gặp ở phần nghe và đọc hiểu',
    color: '#059669',
    tag: 'TOEIC',
    target: '750+',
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

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
const card = 'rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]';

function formatRelativeDate(iso?: string): string {
  if (!iso) return 'Mới tạo';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Mới tạo';
  const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Cập nhật hôm nay';
  if (diffDays === 1) return 'Cập nhật hôm qua';
  if (diffDays < 30) return `Cập nhật ${diffDays} ngày trước`;
  return `Cập nhật ${date.toLocaleDateString('vi-VN')}`;
}

type FolderWithOptionalProgress = VocabularyFolder & {
  progressPercent?: number;
  masteredCount?: number;
};

function getFolderProgress(folder: VocabularyFolder): number | null {
  const f = folder as FolderWithOptionalProgress;
  if (typeof f.progressPercent === 'number' && !Number.isNaN(f.progressPercent)) {
    return Math.max(0, Math.min(100, Math.round(f.progressPercent)));
  }
  if (typeof f.masteredCount === 'number' && folder.wordCount > 0) {
    return Math.max(0, Math.min(100, Math.round((f.masteredCount / folder.wordCount) * 100)));
  }
  return null;
}

export function FolderList({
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
    <div className="space-y-7 animate-fade-up pb-12">
      {/* A low opening band on a readable backing, so the folders are on the first screen */}
      <header className="rounded-2xl bg-[var(--bg-card)]/75 p-5 backdrop-blur-sm lg:flex lg:items-stretch lg:gap-6">
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-black tracking-tight text-[var(--text-primary)]">
              Từ vựng của tôi
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Học từ vựng mỗi ngày – Tiến bộ từng bước!
            </p>
          </div>

          {/* plain counts in one line: they are facts, and only the words are somewhere to go */}
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => onSelect('all')}
              className={`rounded font-bold text-[var(--brand-text)] underline underline-offset-4 cursor-pointer ${focusRing}`}
            >
              {totalWords} từ
            </button>
            <span aria-hidden="true">·</span>
            <span>{folders.length} thư mục</span>
            {unassignedCount > 0 && (
              <button
                type="button"
                onClick={() => onSelect('unassigned')}
                className={`ml-1 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-500/25 cursor-pointer dark:text-amber-200 ${focusRing}`}
              >
                {unassignedCount} chưa phân loại <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            {totalWords > 0 && (
              <button
                type="button"
                onClick={onStudy}
                className={`inline-flex h-10 items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 px-5 text-xs sm:text-sm font-extrabold text-white shadow-sm transition-all cursor-pointer ${focusRing}`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Học từ vựng
              </button>
            )}
            {/* solid only while there is nothing to study yet: one main action at a time */}
            <button
              type="button"
              onClick={onCreate}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${focusRing} ${
                totalWords > 0
                  ? 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)]'
                  : 'bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--on-brand)]'
              }`}
            >
              <FolderPlus className="h-4 w-4" />
              Tạo thư mục
            </button>
            {onImportExcel && (
              <button
                type="button"
                onClick={onImportExcel}
                className={`inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--brand)] transition-colors cursor-pointer ${focusRing}`}
              >
                <FileSpreadsheet className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Nhập Excel
              </button>
            )}
          </div>
        </div>

        <div className="relative hidden w-[40%] max-w-md min-h-44 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)] lg:block">
          <Image
            src="/images/vocab-hero.jpg"
            alt="Góc học từ vựng"
            fill
            sizes="(min-width: 1024px) 28rem, 100vw"
            className="object-cover object-[50%_35%]"
          />
        </div>
      </header>

      {/* Folders */}
      <section aria-label="Thư mục" className="space-y-4 rounded-2xl bg-[var(--bg-card)]/75 p-5 backdrop-blur-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bộ sưu tập thư mục
            </h2>
            {searching && (
              <span className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] px-2.5 py-0.5 text-xs font-bold text-[var(--text-secondary)]">
                {visibleFolders.length}/{folders.length}
              </span>
            )}
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Tìm theo tên thư mục..."
                aria-label="Tìm theo tên thư mục"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand-light)]"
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
              className="w-full sm:w-52"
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
            <button type="button" onClick={onRetry} className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] ${focusRing}`}>
              <RefreshCw className="h-4 w-4" /> Thử lại
            </button>
          </div>
        ) : folders.length === 0 ? (
          <div className="space-y-6">
            <div className="rounded-3xl border border-sky-200/80 dark:border-[var(--border)] bg-gradient-to-b from-sky-50/60 to-white dark:from-slate-900/60 dark:to-[var(--bg-card)] p-8 sm:p-10 text-center flex flex-col items-center gap-4 shadow-sm">
              <VocabEmptyBookIllustration className="w-40 h-auto" />
              <div className="max-w-md space-y-1.5">
                <h3 className="text-lg font-extrabold text-[var(--text-primary)]">
                  Chưa có thư mục từ vựng nào
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Bắt đầu học ngay hôm nay để ghi nhớ nhiều từ vựng hơn nhé!
                </p>
              </div>
              <button
                type="button"
                onClick={onCreate}
                className={`inline-flex h-11 items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-6 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer ${focusRing}`}
              >
                <FolderPlus className="h-4 w-4" />
                Tạo thư mục đầu tiên
              </button>
            </div>

            {showStarterPacks && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
                  Hoặc chọn nhanh một bộ từ gợi ý để bắt đầu:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {STARTER_PACKS.map((pack) => {
                    const isBusy = creatingPack === pack.name;
                    return (
                      <button
                        key={pack.name}
                        type="button"
                        disabled={!onQuickCreateFolder || Boolean(creatingPack)}
                        onClick={() => void handlePackClick(pack)}
                        className="group relative bg-[var(--bg-card)] border border-[var(--border)] hover:border-sky-300 rounded-2xl p-5 text-left shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[170px] overflow-hidden cursor-pointer disabled:opacity-60"
                      >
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
                          <h3 className="font-black text-base text-[var(--text-primary)] group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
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
            )}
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
                className={`inline-flex min-h-11 items-center rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] ${focusRing}`}
              >
                Xóa tìm kiếm
              </button>
            }
          />
        ) : (
          <ul className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleFolders.map((folder) => {
              const menuOpen = menuFolderId === folder.id;
              const folderColor = folder.color || '#2563eb';
              const relativeTime = formatRelativeDate(folder.updatedAt || folder.createdAt);
              const progress = getFolderProgress(folder);
              return (
                <li
                  key={folder.id}
                  className={`group relative ${card} p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)]/40 hover:shadow-md`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(folder.id)}
                    className={`absolute inset-0 rounded-2xl cursor-pointer ${focusRing}`}
                  >
                    <span className="sr-only">
                      {folder.wordCount > 0 ? `Vào học thư mục ${folder.name}, ${folder.wordCount} từ` : `Thêm từ vào thư mục ${folder.name}`}
                    </span>
                  </button>

                  <div className="pointer-events-none relative flex h-full flex-col justify-between gap-3">
                    <div className="flex items-start gap-3.5 pr-8">
                      <span
                        aria-hidden="true"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: `${folderColor}16`,
                          color: folderColor,
                        }}
                      >
                        <BookOpen className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 break-words text-base font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--brand-text)] transition-colors">
                          {folder.name}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--text-muted)]">
                          <span className="font-bold text-[var(--text-primary)]">{folder.wordCount} từ</span>
                          <span aria-hidden="true">·</span>
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>{relativeTime}</span>
                        </p>
                      </div>
                    </div>

                    {folder.description && (
                      <p className="line-clamp-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {folder.description}
                      </p>
                    )}

                    {progress !== null && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[var(--text-secondary)]">Tiến độ học</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">{progress}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end">
                      {/* an empty folder gets an outline, so it can be told apart at a glance */}
                      <span className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold text-[var(--brand-text)] group-hover:border-[var(--brand)] group-hover:bg-[var(--brand)] group-hover:text-[var(--on-brand)] transition-colors ${
                        folder.wordCount > 0 ? 'border-transparent bg-[var(--brand-light)]' : 'border-[var(--brand)]'
                      }`}>
                        {folder.wordCount > 0 ? (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            Vào học ngay
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            Thêm từ
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="absolute right-3 top-4 z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuFolderId(menuOpen ? null : folder.id);
                      }}
                      aria-label={`Tùy chọn thư mục ${folder.name}`}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                    {menuOpen && (
                      <div
                        role="menu"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-0 top-9 w-44 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-card)] py-1 shadow-lg animate-scale-in"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuFolderId(null);
                            onEdit(folder, 'edit');
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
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
