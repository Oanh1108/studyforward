"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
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
import { useT } from '@/lib/i18n/useT';

export type FolderSort = 'recent' | 'az' | 'count';

interface StarterPack {
  name: string;
  description: string;
  color: string;
  tag: string;
}

const STARTER_PACKS: StarterPack[] = [
  {
    name: 'TOEIC Part 5 hay nhầm',
    description: 'Từ loại, giới từ và liên từ dễ mất điểm trong đề TOEIC',
    color: '#e11d48',
    tag: 'TOEIC',
  },
  {
    name: 'Collocations Hợp đồng',
    description: 'Cụm từ thương mại, điều khoản và giao dịch kinh doanh',
    color: '#e11d48',
    tag: 'Business',
  },
  {
    name: 'Giao tiếp văn phòng',
    description: 'Mẫu từ vựng họp hành, báo cáo và email công sở',
    color: '#e11d48',
    tag: 'Office',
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

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600';

function formatFolderDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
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
  onStudy,
  loadError,
  onRetry,
  showStarterPacks,
  onQuickCreateFolder,
}: FolderListProps) {
  const t = useT();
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

  const vocabStats = useMemo(() => {
    const mastered = folders.reduce((sum, f) => sum + Math.min(f.wordCount, f.masteredCount ?? 0), 0);
    const learning = folders.reduce((sum, f) => {
      const m = Math.min(f.wordCount, f.masteredCount ?? 0);
      return sum + (m > 0 ? Math.max(0, f.wordCount - m) : 0);
    }, 0);
    const unlearned = Math.max(0, totalWords - mastered - learning);
    const needReview = Math.max(0, totalWords - mastered);
    return { mastered, learning, unlearned, needReview };
  }, [folders, totalWords]);

  const existingFolderNames = useMemo(
    () => new Set(folders.map((f) => f.name.trim().toLowerCase())),
    [folders],
  );

  const availablePacks = useMemo(
    () => STARTER_PACKS.filter((p) => !existingFolderNames.has(p.name.trim().toLowerCase())),
    [existingFolderNames],
  );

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
    <div className="min-h-[calc(100dvh-2.5rem)] w-full overflow-hidden rounded-3xl border border-zinc-200/70 bg-[#FAFAFA] pb-6 shadow-xs [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1">
      {/* 1. Compact Single-Line Header */}
      <header className="border-b border-zinc-200/60 bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="truncate text-[24px] font-extrabold tracking-tight text-zinc-900">
              {t('Từ vựng của tôi')}
            </h1>
            <span className="hidden shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-[13px] font-semibold tabular-nums text-zinc-600 sm:inline-flex">
              {totalWords} từ · {folders.length} thư mục
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {onImportExcel && (
              <button
                type="button"
                onClick={onImportExcel}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 ${focusRing}`}
              >
                <FileSpreadsheet className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                <span>{t('Nhập Excel')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStudy}
              disabled={totalWords === 0}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 ${focusRing}`}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span className="tabular-nums">Ôn ngay ({vocabStats.needReview})</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Inline Vocabulary Status Strip */}
      <div className="bg-[#FAFAFA]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 text-[13px] text-zinc-600">
              <span className="h-2 w-2 rounded-full bg-zinc-400" aria-hidden="true" />
              <span>Chưa học</span>
              <strong className="font-bold tabular-nums text-zinc-900">{vocabStats.unlearned}</strong>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 text-[13px] text-zinc-600">
              <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
              <span>Đang ôn</span>
              <strong className="font-bold tabular-nums text-zinc-900">{vocabStats.learning}</strong>
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 text-[13px] text-zinc-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>Đã thuộc</span>
              <strong className="font-bold tabular-nums text-zinc-900">{vocabStats.mastered}</strong>
            </span>
            {unassignedCount > 0 && (
              <button
                type="button"
                onClick={() => onSelect('unassigned')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-[13px] font-semibold text-rose-700 hover:bg-rose-100 ${focusRing}`}
              >
                {unassignedCount} từ chưa phân loại
              </button>
            )}
          </div>

          <p className="text-[13px] font-medium text-zinc-500">
            {totalWords === 0
              ? 'Thêm từ vựng để bắt đầu ôn tập'
              : vocabStats.needReview > 0
                ? `Còn ${vocabStats.needReview} từ cần ôn hôm nay`
                : 'Bạn đã thuộc hết toàn bộ từ vựng!'}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] space-y-5 px-5 pt-5 sm:px-8">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-zinc-900">
              {t('Bộ sưu tập thư mục')}
            </h2>
            {searching && (
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-rose-600">
                {visibleFolders.length}/{folders.length}
              </span>
            )}
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center md:w-auto">
            <div className="relative w-full sm:flex-1 md:w-72 lg:w-80">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t('Tìm theo tên thư mục...')}
                aria-label={t('Tìm theo tên thư mục')}
                className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label={t('Xóa tìm kiếm')}
                  className={`absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 ${focusRing}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Select
              value={sortBy}
              onChange={(val) => onSortChange(val as FolderSort)}
              options={[
                { value: 'recent', label: t('Mới cập nhật') },
                { value: 'count', label: t('Nhiều từ nhất') },
                { value: 'az', label: t('Tên A–Z') },
              ]}
              ariaLabel={t('Sắp xếp thư mục')}
              variant="filter"
              className="w-full shrink-0 sm:w-52 [&>button]:!h-11 [&>button]:!rounded-xl [&>button]:!border [&>button]:!border-zinc-200 [&>button]:!bg-white [&>button]:!text-sm [&>button]:!text-zinc-700"
            />
          </div>
        </div>

        {/* 3. Uniform 3-Column Grid */}
        {!isLoaded ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex min-h-[214px] flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-3/4 rounded-lg" />
                  <Skeleton className="h-3 w-1/2 rounded-lg" />
                </div>
                <Skeleton className="h-9 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-8 text-center"
          >
            <p className="text-sm font-semibold text-zinc-700">
              {t('Chưa tải được thư mục của bạn. Kiểm tra mạng rồi thử lại.')}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-700 ${focusRing}`}
            >
              <RefreshCw className="h-4 w-4" /> {t('Thử lại')}
            </button>
          </div>
        ) : searching && visibleFolders.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title={t('Không tìm thấy thư mục nào')}
            description={t('Không có thư mục nào khớp với "{query}".', { query })}
            action={
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className={`inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-rose-600 px-5 text-sm font-bold text-white hover:bg-rose-700 ${focusRing}`}
              >
                {t('Xóa tìm kiếm')}
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleFolders.map((folder) => {
              const menuOpen = menuFolderId === folder.id;
              const mastered = Math.min(folder.wordCount, folder.masteredCount ?? 0);
              const remaining = Math.max(0, folder.wordCount - mastered);
              const masteredPct =
                folder.wordCount > 0 ? Math.round((mastered / folder.wordCount) * 100) : 0;
              const learningPct =
                folder.wordCount > 0 && mastered > 0
                  ? Math.min(100 - masteredPct, Math.round((remaining / folder.wordCount) * 100))
                  : 0;
              const updatedDate = formatFolderDate(folder.updatedAt || folder.createdAt);

              return (
                <div
                  key={folder.id}
                  onClick={() => onSelect(folder.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(folder.id);
                    }
                  }}
                  className={`group relative grid h-full min-h-[224px] cursor-pointer content-between rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm transition-all hover:border-rose-200 hover:shadow-md ${
                    menuOpen ? 'z-20' : ''
                  } ${focusRing}`}
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                      <BookOpen className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-zinc-100 px-3 py-0.5 text-[13px] font-semibold tabular-nums text-zinc-600">
                        {folder.wordCount} từ
                      </span>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuFolderId(menuOpen ? null : folder.id);
                          }}
                          aria-label={t('Tùy chọn thư mục {name}', { name: folder.name })}
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 ${focusRing}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {menuOpen && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-8 z-30 w-40 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuFolderId(null);
                                onEdit(folder, 'edit');
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              <Pencil className="h-3.5 w-3.5 text-zinc-500" /> {t('Đổi tên')}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuFolderId(null);
                                onEdit(folder, 'delete');
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> {t('Xóa thư mục')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle */}
                  <div className="my-4">
                    <h3 className="line-clamp-1 text-[17px] font-bold text-zinc-900 group-hover:text-rose-600 transition-colors">
                      {folder.name}
                    </h3>
                    <p className="mt-1 text-[13px] text-zinc-500">
                      {updatedDate ? `Cập nhật ${updatedDate}` : 'Mới tạo'}
                      {folder.wordCount > 0 && (
                        <>
                          {' · '}
                          <span className={remaining > 0 ? 'font-semibold text-rose-600' : 'text-emerald-600 font-semibold'}>
                            {remaining > 0 ? `Cần ôn ${remaining} từ` : 'Đã thuộc hết'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  {/* Bottom: Segmented Progress + CTA */}
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-zinc-500">Đã thuộc</span>
                        <span className="tabular-nums text-zinc-700">{masteredPct}%</span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200/70">
                        {masteredPct > 0 && (
                          <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${masteredPct}%` }}
                          />
                        )}
                        {learningPct > 0 && (
                          <div
                            className="h-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${learningPct}%` }}
                          />
                        )}
                      </div>
                    </div>

                    <span className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-100 py-2.5 text-[13px] font-bold text-zinc-800 transition-colors group-hover:bg-rose-600 group-hover:text-white">
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>{folder.wordCount > 0 ? t('Vào học ngay') : t('Thêm từ')}</span>
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Last Grid Tile: + Thêm thư mục mới */}
            {!searching && (
              <button
                type="button"
                onClick={onCreate}
                aria-label={t('Thêm thư mục mới')}
                className={`group grid h-full min-h-[224px] cursor-pointer place-items-center content-center gap-2.5 rounded-2xl border-2 border-dashed border-zinc-300 bg-[#FCFCFC] p-5 text-center transition-colors hover:border-rose-300 hover:bg-rose-50/30 ${focusRing}`}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500 transition-colors group-hover:bg-rose-50 group-hover:text-rose-600">
                  <FolderPlus className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[15px] font-bold text-zinc-700 group-hover:text-rose-600">
                  + Thêm thư mục mới
                </span>
                <span className="text-[13px] text-zinc-400">
                  Tạo chủ đề mới để sắp xếp từ vựng gọn gàng
                </span>
              </button>
            )}
          </div>
        )}

        {/* 4. Starter Pack Suggestions (when user has few folders) */}
        {isLoaded &&
          !loadError &&
          !searching &&
          showStarterPacks &&
          folders.length < 4 &&
          availablePacks.length > 0 && (
            <section aria-label="Gợi ý bộ từ mẫu" className="space-y-3.5 pt-2">
              <h3 className="text-[13px] font-bold uppercase tracking-wider text-zinc-500">
                Gợi ý bộ từ mẫu để bắt đầu nhanh
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {availablePacks.map((pack) => {
                  const isBusy = creatingPack === pack.name;
                  return (
                    <div
                      key={pack.name}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                          {pack.tag}
                        </span>
                        <p className="mt-0.5 text-[15px] font-bold text-zinc-900">{pack.name}</p>
                        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-zinc-500">
                          {pack.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!onQuickCreateFolder || Boolean(creatingPack)}
                        onClick={() => void handlePackClick(pack)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 ${focusRing}`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isBusy ? 'Đang thêm...' : 'Thêm'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
      </main>
    </div>
  );
}
