"use client";

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileSpreadsheet,
  FolderOpen,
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
import { VocabEmptyBookIllustration, VocabHeroIllustration } from './VocabIllustrations';
import { VocabBannerControls, VocabBannerPicture, useVocabBanner } from './VocabBanner';
import { useT } from '@/lib/i18n/useT';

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

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] dark:focus-visible:outline-[#60A5FA]';

function getFolderProgress(folder: VocabularyFolder): number | null {
  if (
    typeof folder.masteredCount === 'number' &&
    !Number.isNaN(folder.masteredCount) &&
    folder.wordCount > 0
  ) {
    return Math.max(0, Math.min(100, Math.round((folder.masteredCount / folder.wordCount) * 100)));
  }
  return null;
}

function formatFolderDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getFolderTintStyle(color: string): React.CSSProperties {
  const isSixHex = /^#[0-9a-fA-F]{6}$/.test(color);
  return {
    backgroundColor: isSixHex ? `${color}1A` : `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: isSixHex ? `${color}38` : `color-mix(in srgb, ${color} 26%, transparent)`,
    color,
  };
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
  const t = useT();
  const [menuFolderId, setMenuFolderId] = useState<number | null>(null);
  const [creatingPack, setCreatingPack] = useState<string | null>(null);
  const banner = useVocabBanner();
  const searching = query.trim() !== '';
  const showStats = isLoaded && !loadError;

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
        name: t(pack.name),
        description: t(pack.description),
        color: pack.color,
      });
    } finally {
      setCreatingPack(null);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5 pb-10 animate-fade-up">
      {/* Compact pastel blue & white hero on a solid backing so it stays crisp over the page background */}
      <header className="relative flex min-h-[190px] flex-col justify-center overflow-hidden rounded-3xl border border-[#CFE3FA] bg-gradient-to-br from-[#EAF3FF] via-[#F7FBFF] to-[#FFFFFF] px-4 py-4 sm:px-6 sm:py-5 shadow-[0_10px_30px_-12px_rgba(37,99,235,0.16)] dark:border-[#243A59] dark:from-[#0F1C30] dark:via-[#122238] dark:to-[#142339] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.5)]">
        <VocabBannerPicture banner={banner} />
        {/* Subtle ambient pastel shapes inside the hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#BFDBFE]/45 blur-2xl dark:bg-[#1D4ED8]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-36 w-56 rounded-full bg-[#DCFCE7]/50 blur-2xl dark:bg-[#10B981]/10"
        />

        {/* the bottom padding keeps the buttons clear of the change-picture controls on a narrow screen */}
        <div className="relative flex flex-col gap-4 pb-10 sm:pb-0 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="space-y-1">
              <h1 className={`text-2xl sm:text-[28px] font-extrabold tracking-tight leading-tight ${banner.shown ? 'text-[#FFFFFF] [text-shadow:0_1px_6px_rgb(0_0_0/60%)]' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>
                {t('Từ vựng của tôi')}
              </h1>
              <p className={`text-sm sm:text-[15px] font-medium ${banner.shown ? 'text-[#F1F5F9] [text-shadow:0_1px_6px_rgb(0_0_0/60%)]' : 'text-[#475569] dark:text-[#CBD5E1]'}`}>
                {t('Học từ vựng mỗi ngày – Tiến bộ từng bước! 🚀')}
              </p>
            </div>

            {(showStats || unassignedCount > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                {showStats && (
                  <>
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#FFFFFF] px-3 py-1 text-xs sm:text-[13px] shadow-[0_1px_4px_rgba(15,23,42,0.04)] dark:border-[#294163] dark:bg-[#17263D]">
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DBEAFE] text-[#1D4ED8] dark:bg-[#1E3A5F] dark:text-[#93C5FD]"
                      >
                        <BookOpen className="h-3 w-3" />
                      </span>
                      <span className="font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                        {totalWords}
                      </span>
                      <span className="font-medium text-[#475569] dark:text-[#CBD5E1]">{t('từ vựng')}</span>
                    </div>

                    <div className="inline-flex items-center gap-2 rounded-full border border-[#D1FAE5] bg-[#FFFFFF] px-3 py-1 text-xs sm:text-[13px] shadow-[0_1px_4px_rgba(15,23,42,0.04)] dark:border-[#1E463A] dark:bg-[#17263D]">
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D] dark:bg-[#153D2F] dark:text-[#4ADE80]"
                      >
                        <FolderOpen className="h-3 w-3" />
                      </span>
                      <span className="font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                        {folders.length}
                      </span>
                      <span className="font-medium text-[#475569] dark:text-[#CBD5E1]">{t('thư mục')}</span>
                    </div>
                  </>
                )}

                {unassignedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelect('unassigned')}
                    className={`inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E] transition-colors hover:bg-[#FDE68A] cursor-pointer dark:border-[#92400E]/60 dark:bg-[#451A03]/75 dark:text-[#FCD34D] dark:hover:bg-[#78350F]/80 ${focusRing}`}
                  >
                    <span>{t('{count} chưa phân loại', { count: unassignedCount })}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              {totalWords > 0 && (
                <button
                  type="button"
                  onClick={onStudy}
                  className={`inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#C2410C] to-[#B83A09] px-6 text-sm font-extrabold text-[#FFFFFF] shadow-[0_8px_20px_-6px_rgba(234,88,12,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#AE3A0B] hover:to-[#9A3412] hover:shadow-[0_12px_24px_-6px_rgba(234,88,12,0.6)] cursor-pointer ${focusRing}`}
                >
                  <Play className="h-4 w-4 fill-current" />
                  {t('Học từ vựng')}
                </button>
              )}

              <button
                type="button"
                onClick={onCreate}
                className={`inline-flex items-center gap-2 rounded-xl transition-all duration-200 cursor-pointer ${focusRing} ${
                  totalWords > 0
                    ? 'h-10 border border-[#BFDBFE] bg-[#FFFFFF] px-4 text-xs sm:text-sm font-bold text-[#1D4ED8] shadow-[0_1px_4px_rgba(15,23,42,0.04)] hover:border-[#60A5FA] hover:bg-[#EFF6FF] dark:border-[#2C4568] dark:bg-[#162338] dark:text-[#93C5FD] dark:hover:border-[#60A5FA] dark:hover:bg-[#1D2F4A]'
                    : 'h-11 bg-[#2563EB] px-5 text-sm font-extrabold text-[#FFFFFF] shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)] hover:-translate-y-0.5 hover:bg-[#1D4ED8]'
                }`}
              >
                <FolderPlus className="h-4 w-4" />
                {t('Tạo thư mục')}
              </button>

              {onImportExcel && (
                <button
                  type="button"
                  onClick={onImportExcel}
                  className={`inline-flex h-10 items-center gap-2 rounded-xl border border-[#D5E3F3] bg-[#FFFFFF] px-4 text-xs sm:text-sm font-bold text-[#1E293B] shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition-colors hover:border-[#86EFAC] hover:bg-[#F0FDF4] cursor-pointer dark:border-[#2A3F5D] dark:bg-[#162338] dark:text-[#E2E8F0] dark:hover:border-[#34D399]/60 dark:hover:bg-[#142D28] ${focusRing}`}
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" />
                  {t('Nhập Excel')}
                </button>
              )}
            </div>
          </div>

          {/* Hide on narrow phones to keep the top area focused and prevent crowding */}
          {/* their picture takes the drawing's place */}
          {!banner.shown && (
            <div className="hidden sm:flex shrink-0 items-center justify-center md:pr-2">
              <VocabHeroIllustration className="h-[112px] w-auto md:h-[130px] lg:h-[140px]" />
            </div>
          )}
        </div>
        <VocabBannerControls banner={banner} />
      </header>

      {/* Folder Collection */}
      <section
        aria-label={t('Thư mục')}
        className="space-y-4 rounded-3xl border border-[#DCEBFA] bg-[#FFFFFF]/[0.96] p-4 sm:p-5 backdrop-blur-md shadow-[0_10px_30px_-14px_rgba(15,23,42,0.1)] dark:border-[#22334D] dark:bg-[#0F1929]/[0.96] dark:shadow-[0_12px_32px_-14px_rgba(0,0,0,0.5)]"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              {t('Bộ sưu tập thư mục')}
            </h2>
            {searching && (
              <span className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#1D4ED8] dark:border-[#2B456B] dark:bg-[#182C48] dark:text-[#93C5FD]">
                {visibleFolders.length}/{folders.length}
              </span>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
            <div className="relative w-full sm:flex-1 md:w-64 lg:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t('Tìm theo tên thư mục...')}
                aria-label={t('Tìm theo tên thư mục')}
                className="h-11 w-full rounded-xl border border-[#CFE3FA] bg-[#F8FBFF] pl-10 pr-9 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-4 focus:ring-[#DBEAFE] dark:border-[#263954] dark:bg-[#132034] dark:text-[#F1F5F9] dark:placeholder:text-[#94A3B8] dark:focus:border-[#60A5FA] dark:focus:bg-[#162338] dark:focus:ring-[#1E3A5F]"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label={t('Xóa tìm kiếm')}
                  className={`absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#0F172A] cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#1E3250] dark:hover:text-[#F8FAFC] ${focusRing}`}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <Select
              value={sortBy}
              onChange={(val) => onSortChange(val as FolderSort)}
              options={[
                { value: 'recent', label: t('Cập nhật gần nhất') },
                { value: 'az', label: t('Tên A–Z') },
                { value: 'count', label: t('Số từ (nhiều nhất)') },
              ]}
              ariaLabel={t('Sắp xếp thư mục')}
              variant="filter"
              className="w-full sm:w-52 shrink-0"
            />
          </div>
        </div>

        {!isLoaded ? (
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
            aria-label={t('Đang tải thư mục')}
          >
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex h-[196px] flex-col justify-between rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-5 dark:border-[#243854] dark:bg-[#162338]"
              >
                <div className="flex items-start gap-3">
                  <Skeleton className="h-11 w-11 shrink-0 rounded-2xl bg-[#E2ECF7]! dark:bg-[#22344F]!" />
                  <div className="flex-1 space-y-2 pt-0.5">
                    <Skeleton className="h-4 w-3/4 rounded-lg bg-[#E2ECF7]! dark:bg-[#22344F]!" />
                    <Skeleton className="h-3 w-1/2 rounded-lg bg-[#E2ECF7]! dark:bg-[#22344F]!" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-5 w-16 rounded-full bg-[#E2ECF7]! dark:bg-[#22344F]!" />
                  <Skeleton className="h-4 w-28 rounded-lg bg-[#E2ECF7]! dark:bg-[#22344F]!" />
                </div>
                <Skeleton className="h-10 w-full rounded-xl bg-[#E2ECF7]! dark:bg-[#22344F]!" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 rounded-2xl border border-[#DCEBFA] bg-[#F8FBFF] p-8 text-center dark:border-[#243854] dark:bg-[#162338]"
          >
            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('Chưa tải được thư mục của bạn. Kiểm tra mạng rồi thử lại.')}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#1D4ED8] cursor-pointer ${focusRing}`}
            >
              <RefreshCw className="h-4 w-4" /> {t('Thử lại')}
            </button>
          </div>
        ) : folders.length === 0 ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-[#CFE3FA] bg-gradient-to-b from-[#EFF6FF] to-[#FFFFFF] p-5 sm:p-6 text-center shadow-[0_4px_16px_-6px_rgba(37,99,235,0.1)] dark:border-[#243A59] dark:from-[#132238] dark:to-[#162338]">
              <VocabEmptyBookIllustration className="h-auto w-28 sm:w-32" />
              <div className="max-w-lg space-y-1.5">
                <h3 className="text-lg sm:text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {t('Chưa có thư mục nào?')}
                </h3>
                <p className="text-sm leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  {t('Tạo thư mục đầu tiên để bắt đầu hành trình học từ vựng của bạn nhé!')}
                </p>
              </div>
              <button
                type="button"
                onClick={onCreate}
                className={`inline-flex h-11 items-center gap-2 rounded-2xl bg-[#15803D] px-6 text-sm font-bold text-[#FFFFFF] shadow-[0_8px_18px_-6px_rgba(21,128,61,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#166534] cursor-pointer ${focusRing}`}
              >
                <FolderPlus className="h-4 w-4" />
                {t('Tạo thư mục ngay')}
              </button>
            </div>

            {showStarterPacks && (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-semibold text-[#475569] dark:text-[#CBD5E1]">
                  {t('Hoặc chọn nhanh một bộ từ gợi ý để bắt đầu:')}
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {STARTER_PACKS.map((pack) => {
                    const isBusy = creatingPack === pack.name;
                    return (
                      <button
                        key={pack.name}
                        type="button"
                        disabled={!onQuickCreateFolder || Boolean(creatingPack)}
                        onClick={() => void handlePackClick(pack)}
                        className={`group relative flex min-h-[172px] flex-col justify-between overflow-hidden rounded-2xl border border-[#DCEBFA] bg-[#FFFFFF] p-5 text-left shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#93C5FD] hover:shadow-[0_12px_24px_-8px_rgba(37,99,235,0.14)] cursor-pointer disabled:opacity-60 dark:border-[#243854] dark:bg-[#162338] dark:hover:border-[#60A5FA]/70 ${focusRing}`}
                      >
                        <div
                          className="absolute left-0 right-0 top-0 h-1.5"
                          style={{ backgroundColor: pack.color }}
                        />

                        <div>
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span
                              className="rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FFFFFF]"
                              style={{ backgroundColor: pack.color }}
                            >
                              {pack.tag}
                            </span>
                            <span className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                              {t(pack.target)}
                            </span>
                          </div>
                          <h3 className="text-base font-extrabold text-[#0F172A] transition-colors group-hover:text-[#1D4ED8] dark:text-[#F1F5F9] dark:group-hover:text-[#93C5FD]">
                            {t(pack.name)}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                            {t(pack.description)}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[#EFF6FF] pt-3.5 text-xs font-bold text-[#0F172A] dark:border-[#243854] dark:text-[#E2E8F0]">
                          <span>{isBusy ? t('Đang tạo...') : t('Tạo thư mục này')}</span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] transition-colors group-hover:bg-[#15803D] group-hover:text-[#FFFFFF] dark:bg-[#1E3452] dark:text-[#93C5FD] dark:group-hover:bg-[#16A34A] dark:group-hover:text-[#FFFFFF]">
                            {isBusy ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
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
            title={t('Không tìm thấy thư mục nào')}
            description={t('Không có thư mục nào khớp với "{query}".', { query })}
            action={
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className={`inline-flex min-h-11 items-center rounded-xl bg-[#2563EB] px-5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#1D4ED8] cursor-pointer ${focusRing}`}
              >
                {t('Xóa tìm kiếm')}
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <ul role="list" className="contents">
              {visibleFolders.map((folder) => {
                const menuOpen = menuFolderId === folder.id;
                const folderColor = folder.color || '#2563eb';
                const progress = getFolderProgress(folder);
                const updatedDate = formatFolderDate(folder.updatedAt || folder.createdAt);
                const isEmpty = folder.wordCount === 0;

                return (
                  <li
                    key={folder.id}
                    className={`group relative flex h-full flex-col rounded-2xl border border-[#DCEBFA] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#93C5FD] hover:shadow-[0_14px_26px_-10px_rgba(37,99,235,0.16)] dark:border-[#243854] dark:bg-[#162338] dark:hover:border-[#60A5FA]/70 dark:hover:shadow-[0_14px_28px_-10px_rgba(0,0,0,0.5)] ${
                      menuOpen ? 'z-20' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(folder.id)}
                      className={`absolute inset-0 rounded-2xl cursor-pointer ${focusRing}`}
                    >
                      <span className="sr-only">
                        {folder.wordCount > 0
                          ? t('Vào học thư mục {name}, {count} từ', {
                              name: folder.name,
                              count: folder.wordCount,
                            })
                          : t('Thêm từ vào thư mục {name}', { name: folder.name })}
                      </span>
                    </button>

                    <div className="pointer-events-none relative flex h-full flex-col gap-3">
                      {/* Header: tinted identity icon + name + optional description */}
                      <div className="flex items-start gap-3 pr-8">
                        <span
                          aria-hidden="true"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
                          style={getFolderTintStyle(folderColor)}
                        >
                          <BookOpen className="h-5 w-5" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <h3 className="line-clamp-2 break-words text-[15px] sm:text-base font-extrabold leading-snug text-[#0F172A] transition-colors group-hover:text-[#1D4ED8] dark:text-[#F1F5F9] dark:group-hover:text-[#93C5FD]">
                            {folder.name}
                          </h3>
                          {folder.description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                              {folder.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Metadata: word count + formatted update date */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-bold tabular-nums text-[#1D4ED8] dark:bg-[#1E3A5F]/75 dark:text-[#93C5FD]">
                          {t('{count} từ', { count: folder.wordCount })}
                        </span>
                        {updatedDate && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#64748B] dark:text-[#94A3B8]">
                            <Calendar aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                            <span>{t('Cập nhật {date}', { date: updatedDate })}</span>
                          </span>
                        )}
                      </div>

                      {/* Learning progress bar: only when masteredCount is a number and wordCount > 0 */}
                      {progress !== null && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">
                              {t('Tiến độ học')}
                            </span>
                            <span className="font-extrabold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                              {progress}%
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-valuenow={progress}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={t('Tiến độ học {name}', { name: folder.name })}
                            className="h-2 w-full overflow-hidden rounded-full bg-[#DCFCE7] dark:bg-[#17352B]"
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#22C55E] transition-all duration-300 dark:from-[#10B981] dark:to-[#34D399]"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Bottom action pinned cleanly to card footer */}
                      <div className="mt-auto pt-2">
                        <span
                          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs sm:text-[13px] font-bold transition-colors ${
                            isEmpty
                              ? 'border-[#3B82F6] bg-transparent text-[#1D4ED8] group-hover:border-[#2563EB] group-hover:bg-[#EFF6FF] dark:border-[#60A5FA] dark:bg-transparent dark:text-[#93C5FD] dark:group-hover:bg-[#1E3A5F]/50'
                              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] group-hover:border-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-[#FFFFFF] dark:border-[#2A446B] dark:bg-[#1B3150] dark:text-[#93C5FD] dark:group-hover:border-[#3B82F6] dark:group-hover:bg-[#3B82F6] dark:group-hover:text-[#FFFFFF]'
                          }`}
                        >
                          {isEmpty ? (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              {t('Thêm từ')}
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5 fill-current" />
                              {t('Vào học ngay')}
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Card options menu */}
                    <div className="absolute right-3 top-3.5 z-10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuFolderId(menuOpen ? null : folder.id);
                        }}
                        aria-label={t('Tùy chọn thư mục {name}', { name: folder.name })}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#0F172A] cursor-pointer dark:text-[#94A3B8] dark:hover:bg-[#223552] dark:hover:text-[#F8FAFC] ${focusRing}`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {menuOpen && (
                        <div
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 w-44 overflow-hidden rounded-xl border border-[#DCEBFA] bg-[#FFFFFF] py-1 shadow-[0_14px_30px_-6px_rgba(15,23,42,0.18)] animate-scale-in dark:border-[#2B4060] dark:bg-[#162338] dark:shadow-[0_16px_32px_-6px_rgba(0,0,0,0.6)]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuFolderId(null);
                              onEdit(folder, 'edit');
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#EFF6FF] cursor-pointer dark:text-[#F1F5F9] dark:hover:bg-[#223552]"
                          >
                            <Pencil className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" /> {t('Đổi tên')}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuFolderId(null);
                              onEdit(folder, 'delete');
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2] cursor-pointer dark:text-[#F87171] dark:hover:bg-[#450A0A]/40"
                          >
                            <Trash2 className="h-4 w-4" /> {t('Xóa thư mục')}
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Purposeful dashed create-folder tile when not searching (outside <ul> so it is not an <li>) */}
            {!searching && (
              <button
                type="button"
                onClick={onCreate}
                aria-label={t('Thêm thư mục mới')}
                className={`group flex min-h-[188px] h-full w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#BFDBFE] bg-[#F8FBFF]/95 p-5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6] hover:bg-[#EFF6FF] cursor-pointer dark:border-[#2A4266] dark:bg-[#132034]/90 dark:hover:border-[#60A5FA] dark:hover:bg-[#1A2C46] ${focusRing}`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] transition-colors group-hover:bg-[#2563EB] group-hover:text-[#FFFFFF] dark:bg-[#1E3A5F] dark:text-[#93C5FD] dark:group-hover:bg-[#3B82F6] dark:group-hover:text-[#FFFFFF]"
                >
                  <FolderPlus className="h-5 w-5" />
                </span>
                <span className="text-sm font-extrabold text-[#1E3A8A] transition-colors group-hover:text-[#1D4ED8] dark:text-[#DBEAFE]">
                  {t('Thêm thư mục mới')}
                </span>
                <span
                  aria-hidden="true"
                  className="max-w-[210px] text-xs font-medium leading-relaxed text-[#64748B] dark:text-[#94A3B8]"
                >
                  {t('Tạo thêm chủ đề để sắp xếp từ vựng gọn gàng hơn')}
                </span>
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
