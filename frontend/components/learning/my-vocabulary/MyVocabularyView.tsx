"use client";
import { ArrowLeft, Check, ChevronDown, ClipboardList, Download, Eye, FileSpreadsheet, FolderOpen, Library, Pencil, Plus, Search, Target, X } from "lucide-react";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { VocabularyFolder, MyVocabularyWord, myVocabApi } from '@/lib/myVocabApi';
import { FolderModal } from './FolderModal';
import { WordModal } from './WordModal';
import { MoveWordModal } from './MoveWordModal';
import { ExcelImportModal } from './ExcelImportModal';
import { AiSuggestMeaningModal } from './AiSuggestMeaningModal';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { toast } from '@/lib/toastStore';
import { SupportedLanguage, getLanguageInfo } from '@/lib/languages';
import { useVocabVisibility } from './useVocabVisibility';
import { Select } from '@/components/ui/Select';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { FolderList } from './FolderList';
import { WordListSection } from './WordListSection';
import { readSession, writeSession } from '@/lib/sessionState';
import { errorMessage } from '@/lib/errors';

interface MyVocabularyViewProps {
  onOpenStudySession?: (folderId?: number | null) => void;
}

export function MyVocabularyView({ onOpenStudySession }: MyVocabularyViewProps = {}) {
  const { user, currentLanguage, switchLanguage } = useAuth();
  const t = useT();
  const currentLangInfo = getLanguageInfo(currentLanguage);

  // Data states
  const [folders, setFolders] = useState<VocabularyFolder[]>([]);
  const [hasLoadedFolders, setHasLoadedFolders] = useState<boolean>(false);
  const [unassignedCount, setUnassignedCount] = useState<number>(0);
  const [words, setWords] = useState<MyVocabularyWord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Selected folder: null means NO folder is selected yet (initial state from URL or null)
  const [selectedFolderId, setSelectedFolderId] = useState<number | 'all' | 'unassigned' | null>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('folderId');
      if (param === 'all') return 'all';
      if (param === 'unassigned') return 'unassigned';
      if (param && !isNaN(Number(param))) return Number(param);
    }
    return null;
  });
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  // What the server is asked for: the box is followed after a short pause, not on every key.
  const [searchQuery, setSearchQuery] = useState<string>('');
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchKeyword.trim()), searchKeyword ? 300 : 0);
    return () => clearTimeout(timer);
  }, [searchKeyword]);
  const [folderLoadFailed, setFolderLoadFailed] = useState(false);
  // the moment the page was opened, to mark words whose review is due
  const [openedAt] = useState(() => Date.now());
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'learning' | 'mastered'>('all');

  // Review visibility config (Show word, meaning, synonyms, antonyms)
  // Individually revealed items: key is `${wordId}_${field}`
  const { visibility, revealedMap, resetReveals, updateVisibility, handleShowAll, toggleReveal } = useVocabVisibility(user);

  // Race condition tracker for rapid folder switching
  const activeRequestIdRef = useRef<number>(0);

  // Modals state
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderToEdit, setFolderToEdit] = useState<VocabularyFolder | null>(null);
  const [folderModalInitialMode, setFolderModalInitialMode] = useState<'edit' | 'delete'>('edit');
  const [folderSearchQuery, setFolderSearchQuery] = useState<string>('');
  const [folderSortBy, setFolderSortBy] = useState<'recent' | 'az' | 'count'>('recent');

  const [isWordModalOpen, setIsWordModalOpen] = useState(false);
  const [wordToEdit, setWordToEdit] = useState<MyVocabularyWord | null>(null);

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [wordToMove, setWordToMove] = useState<MyVocabularyWord | null>(null);

  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);

  // AI Suggest Meaning Modal state
  const [isAiMeaningModalOpen, setIsAiMeaningModalOpen] = useState(false);
  const [wordForAiMeaning, setWordForAiMeaning] = useState<MyVocabularyWord | null>(null);

  // Pagination / Load more for long word lists
  const [visibleCount, setVisibleCount] = useState<number>(30);

  // A reload keeps the filters of the list the user was looking at (per folder, per browser tab).
  // Opening another folder resets them as before; this only restores them once, on mount.
  const [filtersRestored, setFiltersRestored] = useState(false);
  useEffect(() => {
    const saved = readSession(`sf_vocab_filters_${selectedFolderId ?? 'list'}`) as Record<string, unknown> | undefined;
    if (saved && typeof saved === 'object') {
      if (typeof saved.searchKeyword === 'string') setSearchKeyword(saved.searchKeyword);
      if (saved.statusFilter === 'all' || saved.statusFilter === 'new' || saved.statusFilter === 'learning' || saved.statusFilter === 'mastered') setStatusFilter(saved.statusFilter);
      if (typeof saved.folderSearchQuery === 'string') setFolderSearchQuery(saved.folderSearchQuery);
      if (saved.folderSortBy === 'recent' || saved.folderSortBy === 'az' || saved.folderSortBy === 'count') setFolderSortBy(saved.folderSortBy);
    }
    setFiltersRestored(true);
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!filtersRestored) return;
    writeSession(`sf_vocab_filters_${selectedFolderId ?? 'list'}`, { searchKeyword, statusFilter, folderSearchQuery, folderSortBy });
  }, [filtersRestored, selectedFolderId, searchKeyword, statusFilter, folderSearchQuery, folderSortBy]);

  // Helper to extract Vietnamese meaning from standard and backward-compatible fields
  const getWordMeaning = (
    item: (MyVocabularyWord & { vietnameseMeaning?: string; definition?: string; translation?: string; viMeaning?: string }) | null | undefined,
  ): string => {
    if (!item) return '';
    const val = item.meaning || item.vietnameseMeaning || item.definition || item.translation || item.viMeaning;
    return typeof val === 'string' ? val.trim() : '';
  };


  // Fetch Folders filtered by currentLanguage
  const fetchFolders = useCallback(async () => {
    try {
      const data = await myVocabApi.getFolders(currentLanguage);
      setFolders(data.folders);
      setUnassignedCount(data.unassignedCount);
      setFolderLoadFailed(false);
    } catch {
      setFolderLoadFailed(true);
    } finally {
      setHasLoadedFolders(true);
    }
  }, [currentLanguage]);

  // Fetch Words filtered by currentLanguage and selectedFolderId
  const fetchWords = useCallback(async () => {
    if (selectedFolderId === null) {
      setWords([]);
      setIsLoading(false);
      return;
    }

    const requestId = ++activeRequestIdRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const queryParams: Parameters<typeof myVocabApi.getMyWords>[0] = {
        language: currentLanguage,
      };
      if (selectedFolderId !== 'all') {
        queryParams.folderId = selectedFolderId;
      }
      if (statusFilter !== 'all') {
        queryParams.status = statusFilter;
      }
      if (searchQuery) {
        queryParams.search = searchQuery;
      }

      const list = await myVocabApi.getMyWords(queryParams);
      // Prevent race conditions: ignore if newer request started
      if (requestId !== activeRequestIdRef.current) return;
      setWords(list);
    } catch (err) {
      if (requestId !== activeRequestIdRef.current) return;
      setError(errorMessage(err, t('Không thể tải danh sách từ vựng.')));
    } finally {
      if (requestId === activeRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [selectedFolderId, statusFilter, searchQuery, currentLanguage, t]);

  // Synchronize browser history and popstate events (Browser Back / Forward buttons)
  useEffect(() => {
    const handlePopState = () => {
      const param = new URLSearchParams(window.location.search).get('folderId');
      if (param === 'all') {
        setSelectedFolderId('all');
      } else if (param === 'unassigned') {
        setSelectedFolderId('unassigned');
      } else if (param && !isNaN(Number(param))) {
        setSelectedFolderId(Number(param));
      } else {
        setSelectedFolderId(null);
      }
      setSearchKeyword('');
      setStatusFilter('all');
      resetReveals();
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [resetReveals]);

  /** Shows a folder and keeps the address in step, so reload and Back land where the learner was. */
  const showFolder = (folderId: number | 'all' | 'unassigned') => {
    if (folderId !== selectedFolderId) setWords([]);
    setSelectedFolderId(folderId);
    const url = new URL(window.location.href);
    url.searchParams.set('folderId', String(folderId));
    window.history.pushState({ folderId }, '', url.toString());
  };

  // When switching folder: reset search, status filter, and individual reveals
  const handleSelectFolder = (folderId: number | 'all' | 'unassigned') => {
    setSearchKeyword('');
    setStatusFilter('all');
    resetReveals();
    showFolder(folderId);
  };

  const studyNow = (folderId: number | null) => {
    onOpenStudySession?.(folderId);
  };

  // Return to folders list (selectedFolderId = null) and clear URL param
  const handleBackToFolders = () => {
    setSelectedFolderId(null);
    setWords([]);
    setSearchKeyword('');
    setStatusFilter('all');
    resetReveals();

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('folderId');
      window.history.pushState(null, '', url.toString());
    }
  };

  // When language switches: clear folder selection, reset words, clear revealedMap, clean URL
  const shownLanguage = useRef(currentLanguage);
  useEffect(() => {
    if (shownLanguage.current === currentLanguage) return;
    shownLanguage.current = currentLanguage;
    setSelectedFolderId(null);
    setWords([]);
    resetReveals();
    setSearchKeyword('');
    setStatusFilter('all');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('folderId')) {
        url.searchParams.delete('folderId');
        window.history.replaceState(null, '', url.toString());
      }
    }
  }, [currentLanguage, resetReveals]);

  // Fetch folders on language change
  useEffect(() => {
    fetchFolders();
  }, [fetchFolders]);

  // Fetch words when folder, search, filter or language change
  useEffect(() => {
    fetchWords();
  }, [fetchWords]);

  // Delete word alert state
  const [wordToDelete, setWordToDelete] = useState<MyVocabularyWord | null>(null);
  const [isDeletingWord, setIsDeletingWord] = useState(false);

  // Delete word handler
  const confirmDeleteWord = async () => {
    if (!wordToDelete) return;
    setIsDeletingWord(true);
    try {
      await myVocabApi.deleteMyWord(wordToDelete.id);
      toast.success(t('Đã xóa từ "{word}" thành công', { word: wordToDelete.word }));
      setWordToDelete(null);
      fetchWords();
      fetchFolders();
    } catch (err) {
      toast.error(errorMessage(err, t('Lỗi khi xóa từ')));
    } finally {
      setIsDeletingWord(false);
    }
  };

  const handleDeleteWord = (word: MyVocabularyWord) => {
    setWordToDelete(word);
  };

  // Active folder object
  const activeFolder = useMemo(() => {
    if (typeof selectedFolderId === 'number') {
      return folders.find((f) => f.id === selectedFolderId) || null;
    }
    return null;
  }, [folders, selectedFolderId]);

  const totalWordsInAllFolders = useMemo(() => {
    return folders.reduce((sum, f) => sum + f.wordCount, 0) + unassignedCount;
  }, [folders, unassignedCount]);

  const selectedFolderTitle = useMemo(() => {
    if (selectedFolderId === 'all') return t('Tất cả từ vựng');
    if (selectedFolderId === 'unassigned') return t('Chưa phân loại');
    if (typeof selectedFolderId === 'number') return activeFolder?.name || t('Thư mục');
    return '';
  }, [selectedFolderId, activeFolder, t]);

  // Language-specific target word label
  const targetWordLabel = useMemo(() => {
    if (currentLanguage === 'en') return t('Hiện từ tiếng Anh');
    return t('Hiện từ {name}', { name: currentLangInfo.name });
  }, [currentLanguage, currentLangInfo.name, t]);

  const isAnyHidden = useMemo(() => {
    return !visibility.showWord || !visibility.showMeaning || !visibility.showSynonyms || !visibility.showAntonyms;
  }, [visibility]);

  // Reset pagination when folder, search keyword, or status filter changes
  useEffect(() => {
    setVisibleCount(30);
  }, [selectedFolderId, searchKeyword, statusFilter]);

  // Client-side search and sorting for folder list (does NOT mutate original folders data)
  const filteredFolders = useMemo(() => {
    let result = [...folders];

    if (folderSearchQuery.trim()) {
      const q = folderSearchQuery.trim().toLowerCase();
      result = result.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.description && f.description.toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => {
      if (folderSortBy === 'az') {
        return a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
      }
      if (folderSortBy === 'count') {
        return (b.wordCount || 0) - (a.wordCount || 0);
      }
      // 'recent' default: sort by updatedAt or createdAt desc
      const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime() || a.id;
      const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime() || b.id;
      return timeB - timeA;
    });

    return result;
  }, [folders, folderSearchQuery, folderSortBy]);

  const displayedWords = useMemo(() => {
    return words.slice(0, visibleCount);
  }, [words, visibleCount]);

  /** Words in what is open (not only those matching the search). */
  const wordsInView = selectedFolderId === 'all' ? totalWordsInAllFolders : selectedFolderId === 'unassigned' ? unassignedCount : (activeFolder?.wordCount ?? words.length);

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-up">

      {/* ========================================================
          RESPONSIVE LAYOUT
          - selectedFolderId === null: Trang danh sách thư mục (State 1)
          - selectedFolderId !== null: Màn hình chi tiết từ vựng của thư mục (State 2)
         ======================================================== */}
      {selectedFolderId === null ? (
        <FolderList
          languageName={currentLangInfo.name}
          languageFlag={currentLangInfo.flag}
          isLoaded={hasLoadedFolders}
          folders={folders}
          visibleFolders={filteredFolders}
          totalWords={totalWordsInAllFolders}
          unassignedCount={unassignedCount}
          query={folderSearchQuery}
          onQueryChange={setFolderSearchQuery}
          sortBy={folderSortBy}
          onSortChange={setFolderSortBy}
          onSelect={handleSelectFolder}
          onCreate={() => {
            setFolderToEdit(null);
            setFolderModalInitialMode('edit');
            setIsFolderModalOpen(true);
          }}
          onEdit={(folder, mode) => {
            setFolderToEdit(folder);
            setFolderModalInitialMode(mode);
            setIsFolderModalOpen(true);
          }}
          onImportExcel={() => setIsExcelModalOpen(true)}
          onStudy={() => studyNow(null)}
          loadError={folderLoadFailed}
          onRetry={() => {
            setHasLoadedFolders(false);
            fetchFolders();
          }}
          showStarterPacks={currentLanguage === 'en'}
          onQuickCreateFolder={async (pack) => {
            try {
              const created = await myVocabApi.createFolder({
                ...pack,
                language: currentLanguage,
              });
              toast.success(t('Đã tạo thư mục "{name}"', { name: pack.name }));
              await fetchFolders();
              handleSelectFolder(created.id);
            } catch (err) {
              toast.error(errorMessage(err, t('Không thể tạo thư mục')));
            }
          }}
        />
      ) : (
        /* ========================================================
           STATE 2: MÀN HÌNH TỪ VỰNG TRONG THƯ MỤC (RIÊNG BIỆT)
           - Ẩn HOÀN TOÀN danh sách thư mục bên trái (không cột trái).
           - Toàn bộ chiều rộng dành cho nội dung từ vựng.
           - Header phân tầng: Hàng 1 = Quay lại, Hàng 2 = Tên đầy đủ + số từ, Hàng 3 = Thao tác.
           - Không có nút "Tạo thư mục" ở màn hình này.
           - Tên thư mục xuống dòng tự nhiên, không bị ép thành "...".
           ======================================================== */
        <div className="w-full space-y-4 animate-fade-up">
          {typeof selectedFolderId === 'number' && hasLoadedFolders && !folderLoadFailed && !activeFolder ? (
            /* Trạng thái lỗi khi thư mục không tồn tại hoặc không thuộc tài khoản */
            <div className="p-8 md:p-12 text-center bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                <FolderOpen className="h-8 w-8" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="text-base md:text-lg font-bold text-[var(--text-primary)]">
                  {t('Thư mục không tồn tại')}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t('Thư mục này không tồn tại hoặc bạn không có quyền truy cập vào tài nguyên này.')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleBackToFolders}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20 active:scale-95 cursor-pointer"
              >
                {t('← Quay lại danh sách thư mục')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* ========================================================
                  FOLDER HEADER, ACTIONS AND FILTER TOOLBAR
                 ======================================================== */}
              {/* one card under the whole top part, so no text sits straight on the moving background */}
              <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <button type="button" onClick={handleBackToFolders} aria-label={t('Quay lại danh sách thư mục')} title={t('Quay lại danh sách thư mục')} className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                        {selectedFolderId === 'all' ? <Library className="h-5 w-5" /> : <FolderOpen className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                      <h1 className="min-w-0 break-words text-2xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-3xl">
                        {selectedFolderTitle}
                      </h1>
                      {activeFolder && (
                        <button
                          type="button"
                          onClick={() => {
                            setFolderToEdit(activeFolder);
                            setIsFolderModalOpen(true);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
                          title={t('Đổi tên thư mục')}
                          aria-label={t('Đổi tên thư mục')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      </div>
                      <p className="text-sm font-medium text-[var(--text-secondary)]">
                      {selectedFolderId === 'all'
                        ? t('{count} từ', { count: totalWordsInAllFolders })
                        : selectedFolderId === 'unassigned'
                        ? t('{count} từ', { count: unassignedCount })
                        : t('{count} từ', { count: activeFolder?.wordCount ?? words.length })}
                      {activeFolder?.description && <span className="text-[var(--text-muted)]"> · {activeFolder.description}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWordToEdit(null);
                        setIsWordModalOpen(true);
                      }}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                      title={t('Thêm từ mới vào thư mục này')}
                      aria-label={t('Thêm từ mới vào thư mục này')}
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t('Thêm từ mới')}</span>
                    </button>

                    <ActionMenu
                      buttonClassName="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                      button={<><Download className="h-4 w-4" /><span>{t('Nhập từ')}</span><ChevronDown className="h-4 w-4 text-[var(--text-muted)]" /></>}
                    >
                      <button type="button" role="menuitem" onClick={() => setIsPasteModalOpen(true)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]">
                        <ClipboardList className="h-4 w-4 text-[var(--text-muted)]" /> {t('Dán danh sách')}
                      </button>
                      <button type="button" role="menuitem" onClick={() => setIsExcelModalOpen(true)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]">
                        <FileSpreadsheet className="h-4 w-4 text-[var(--text-muted)]" /> {t('Nhập Excel')}
                      </button>
                    </ActionMenu>

                    <button
                      type="button"
                      onClick={() => studyNow(typeof selectedFolderId === 'number' ? selectedFolderId : null)}
                      disabled={words.length === 0}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-[var(--text-inverse)] shadow-[0_8px_20px_-8px_var(--brand)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                      title={t('Học flashcard, trắc nghiệm, luyện gõ và nghe viết')}
                    >
                      <Target className="h-4 w-4" />
                      <span>{t('Học từ vựng')}</span>
                    </button>
                  </div>
                </div>

                {/* Search, status filter and display options: not for a word or two, unless something is already filtered or hidden */}
                {(wordsInView > 2 || searchKeyword !== '' || statusFilter !== 'all' || isAnyHidden) && (
                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
                    <div className="relative flex-1">
                      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                        placeholder={t('Tìm kiếm trong thư mục này...')}
                        className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] pl-11 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15"
                        aria-label={t('Tìm kiếm từ vựng trong thư mục')}
                      />
                      {searchKeyword && (
                        <button
                          type="button"
                          onClick={() => setSearchKeyword('')}
                          className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          aria-label={t('Xóa tìm kiếm')}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <Select
                      value={statusFilter}
                      onChange={(val) => setStatusFilter(val)}
                      options={[
                        { value: 'all', label: t('Tất cả trạng thái') },
                        { value: 'new', label: t('Mới') },
                        { value: 'learning', label: t('Đang học') },
                        { value: 'mastered', label: t('Đã thuộc') },
                      ]}
                      ariaLabel={t('Lọc theo trạng thái')}
                      variant="filter"
                      className="w-full lg:w-52"
                    />

                    <div className="self-start lg:self-auto">
                      <ActionMenu
                        closeOnPick={false}
                        panelClassName="w-64"
                        buttonClassName="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                        button={
                          <>
                            <Eye className="h-4 w-4" />
                            <span>{t('Hiển thị')}</span>
                            {isAnyHidden && <span className="h-2 w-2 rounded-full bg-[var(--brand)]" aria-label={t('Đang ẩn một số nội dung')} />}
                            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                          </>
                        }
                      >
                        <div className="flex flex-col gap-1">
                          {[
                            { key: 'showWord', label: targetWordLabel },
                            { key: 'showMeaning', label: t('Nghĩa tiếng Việt') },
                            { key: 'showSynonyms', label: t('Đồng nghĩa') },
                            { key: 'showAntonyms', label: t('Trái nghĩa') },
                          ].map(({ key, label }) => (
                            <label key={key} className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]">
                              <span>{label}</span>
                              <input
                                type="checkbox"
                                checked={visibility[key as 'showWord' | 'showMeaning' | 'showSynonyms' | 'showAntonyms']}
                                onChange={(e) => updateVisibility({ [key]: e.target.checked })}
                                className="h-4 w-4 cursor-pointer rounded accent-[var(--brand)]"
                              />
                            </label>
                          ))}
                          {isAnyHidden && (
                            <button
                              type="button"
                              onClick={handleShowAll}
                              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-light)] px-3 py-2.5 text-sm font-bold text-[var(--brand-text)] hover:brightness-95"
                              title={t('Hiện lại toàn bộ từ, nghĩa, đồng nghĩa và trái nghĩa')}
                              aria-label={t('Hiện tất cả nội dung bị ẩn')}
                            >
                              <Check className="h-4 w-4" /> {t('Hiện tất cả')}
                            </button>
                          )}
                        </div>
                      </ActionMenu>
                    </div>
                  </div>
                )}
              </div>

          <WordListSection
            currentLanguage={currentLanguage}
            selectedFolderId={selectedFolderId}
            words={words}
            displayedWords={displayedWords}
            isLoading={isLoading}
            error={error}
            fetchWords={fetchWords}
            searchKeyword={searchKeyword}
            setSearchKeyword={setSearchKeyword}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            openedAt={openedAt}
            visibility={visibility}
            revealedMap={revealedMap}
            toggleReveal={toggleReveal}
            visibleCount={visibleCount}
            setVisibleCount={setVisibleCount}
            currentLangInfo={currentLangInfo}
            getWordMeaning={getWordMeaning}
            handleDeleteWord={handleDeleteWord}
            setIsWordModalOpen={setIsWordModalOpen}
            setWordToEdit={setWordToEdit}
            setIsMoveModalOpen={setIsMoveModalOpen}
            setWordToMove={setWordToMove}
            setIsExcelModalOpen={setIsExcelModalOpen}
            setIsPasteModalOpen={setIsPasteModalOpen}
            setIsAiMeaningModalOpen={setIsAiMeaningModalOpen}
            setWordForAiMeaning={setWordForAiMeaning}
          />
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          MODALS
         ======================================================== */}
      {/* 1. Folder Modal */}
      <FolderModal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        folderToEdit={folderToEdit}
        initialMode={folderModalInitialMode}
        onSuccess={async (updatedFolder, deletedId) => {
          await fetchFolders();
          if (deletedId) {
            toast.success(t('Đã xóa thư mục và các từ vựng bên trong'));
            if (selectedFolderId === deletedId) {
              handleBackToFolders();
            }
            fetchWords();
          } else if (updatedFolder) {
            toast.success(folderToEdit ? t('Đã cập nhật thư mục') : t('Đã tạo thư mục thành công'));
            if (!folderToEdit) {
              if (updatedFolder.language && updatedFolder.language !== currentLanguage) {
                await switchLanguage(updatedFolder.language as SupportedLanguage);
              }
              shownLanguage.current = (updatedFolder.language as SupportedLanguage) || currentLanguage;
              showFolder(updatedFolder.id);
            }
            fetchWords();
          }
        }}
      />

      {/* 2. Word Modal */}
      <WordModal
        isOpen={isWordModalOpen}
        onClose={() => setIsWordModalOpen(false)}
        wordToEdit={wordToEdit}
        folders={folders}
        activeFolderId={typeof selectedFolderId === 'number' ? selectedFolderId : null}
        onSuccess={(savedWord, isNew) => {
          toast.success(isNew ? t('Đã thêm từ "{word}"', { word: savedWord.word }) : t('Đã cập nhật từ "{word}"', { word: savedWord.word }));
          fetchWords();
          fetchFolders();
          const visibleHere = selectedFolderId === 'all' || selectedFolderId === savedWord.folderId;
          if (isNew && !visibleHere) showFolder(savedWord.folderId ?? 'all');
        }}
        onBulkSuccess={({ added, skipped, folderId }) => {
          toast.success(
            skipped
              ? t('Đã thêm {added} từ vựng (bỏ qua {skipped} từ trùng)', { added, skipped })
              : t('Đã thêm {added} từ vựng', { added }),
          );
          fetchWords();
          fetchFolders();
          showFolder(folderId ?? 'all');
        }}
      />

      {/* 3. Move Word Modal */}
      <MoveWordModal
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        word={wordToMove}
        folders={folders}
        onSuccess={(updated) => {
          toast.success(t('Đã chuyển từ "{word}" sang thư mục khác', { word: updated.word }));
          fetchWords();
          fetchFolders();
        }}
      />

      {/* 4. Excel Import Modal */}
      <ExcelImportModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        folders={folders}
        activeFolderId={typeof selectedFolderId === 'number' ? selectedFolderId : null}
        onSuccess={(result) => {
          toast.success(t('Đã nhập thành công {count} từ vựng từ Excel!', { count: result.count }));
          fetchFolders();
          fetchWords();
          if (result.folderId && result.folderId !== selectedFolderId) showFolder(result.folderId);
        }}
      />

      {/* 4.5. Paste List Modal (Reusing ExcelImportModal with mode='paste') */}
      <ExcelImportModal
        isOpen={isPasteModalOpen}
        mode="paste"
        onClose={() => setIsPasteModalOpen(false)}
        folders={folders}
        activeFolderId={typeof selectedFolderId === 'number' ? selectedFolderId : null}
        onSuccess={(result) => {
          toast.success(t('Đã dán thành công {count} từ vựng!', { count: result.count }));
          fetchFolders();
          fetchWords();
          if (result.folderId && result.folderId !== selectedFolderId) showFolder(result.folderId);
        }}
      />

      {/* 7. AI Suggest Meaning Modal */}
      <AiSuggestMeaningModal
        isOpen={isAiMeaningModalOpen}
        onClose={() => {
          setIsAiMeaningModalOpen(false);
          setWordForAiMeaning(null);
        }}
        word={wordForAiMeaning}
        currentLanguage={currentLanguage}
        onMeaningApplied={(updated) => {
          toast.success(t('Đã lưu nghĩa tiếng Việt cho từ "{word}"', { word: updated.word }));
          fetchWords();
        }}
      />

      {/* 8. Alert Dialog for Deletion */}
      <AlertDialog
        isOpen={!!wordToDelete}
        onClose={() => setWordToDelete(null)}
        onConfirm={confirmDeleteWord}
        title={t('Xóa từ vựng?')}
        description={
          wordToDelete ? (
            <span>
              {t('Bạn có chắc chắn muốn xóa từ')}{' '}
              <strong className="text-[var(--text-primary)] font-bold">&quot;{wordToDelete.word}&quot;</strong>?
              <br />
              {t('Từ vựng này sẽ bị xóa khỏi toàn bộ dữ liệu và tiến độ học sẽ bị mất.')}
            </span>
          ) : null
        }
        cancelText={t('Hủy')}
        confirmText={t('Xóa')}
        isProcessing={isDeletingWord}
      />
    </div>
  );
}
