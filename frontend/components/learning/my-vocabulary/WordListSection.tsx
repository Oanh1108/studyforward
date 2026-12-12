"use client";

import React from 'react';
import { ClipboardList, Trash2, Volume2, Eye, EyeOff, FileSpreadsheet, FolderOpen, Pencil, Plus, Search, Sparkles, X } from "lucide-react";
import type { Dispatch, SetStateAction } from 'react';
import type { MyVocabularyWord } from '@/lib/myVocabApi';
import type { getLanguageInfo } from '@/lib/languages';
import { getPrimaryReading } from '@/lib/languages';
import { speakText } from '../speechHelper';
import { toast } from '@/lib/toastStore';
import type { VocabVisibilityConfig } from './useVocabVisibility';

type Setter<T> = Dispatch<SetStateAction<T>>;
type RevealField = 'word' | 'meaning' | 'synonyms' | 'antonyms';

export interface WordListSectionProps {
  currentLanguage: string;
  selectedFolderId: number | 'all' | 'unassigned' | null;
  words: MyVocabularyWord[];
  displayedWords: MyVocabularyWord[];
  isLoading: boolean;
  error: string | null;
  fetchWords: () => void;
  searchKeyword: string;
  setSearchKeyword: Setter<string>;
  statusFilter: 'all' | 'new' | 'learning' | 'mastered';
  setStatusFilter: Setter<'all' | 'new' | 'learning' | 'mastered'>;
  openedAt: number;
  visibility: VocabVisibilityConfig;
  revealedMap: Record<string, boolean>;
  toggleReveal: (wordId: number, field: RevealField) => void;
  visibleCount: number;
  setVisibleCount: Setter<number>;
  currentLangInfo: ReturnType<typeof getLanguageInfo>;
  getWordMeaning: (item: MyVocabularyWord | null | undefined) => string;
  handleDeleteWord: (word: MyVocabularyWord) => void;
  setIsWordModalOpen: Setter<boolean>;
  setWordToEdit: Setter<MyVocabularyWord | null>;
  setIsMoveModalOpen: Setter<boolean>;
  setWordToMove: Setter<MyVocabularyWord | null>;
  setIsExcelModalOpen: Setter<boolean>;
  setIsPasteModalOpen: Setter<boolean>;
  setIsAiMeaningModalOpen: Setter<boolean>;
  setWordForAiMeaning: Setter<MyVocabularyWord | null>;
}

/** The words of the open folder as cards, with the loading, error and empty states. */
export function WordListSection({
  currentLanguage,
  selectedFolderId,
  words,
  displayedWords,
  isLoading,
  error,
  fetchWords,
  searchKeyword,
  setSearchKeyword,
  statusFilter,
  setStatusFilter,
  openedAt,
  visibility,
  revealedMap,
  toggleReveal,
  visibleCount,
  setVisibleCount,
  currentLangInfo,
  getWordMeaning,
  handleDeleteWord,
  setIsWordModalOpen,
  setWordToEdit,
  setIsMoveModalOpen,
  setWordToMove,
  setIsExcelModalOpen,
  setIsPasteModalOpen,
  setIsAiMeaningModalOpen,
  setWordForAiMeaning,
}: WordListSectionProps) {
  return (
    <>
            {/* ========================================================
                WORD LIST / CARDS
               ======================================================== */}
            {isLoading && words.length === 0 ? (
                  <div className="p-8 text-center bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl space-y-2">
                    <span className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin inline-block" />
                    <p className="text-xs text-[var(--text-muted)]">Đang tải danh sách từ vựng...</p>
                  </div>
                ) : error ? (
                  <div className="p-6 text-center bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 space-y-2">
                    <p className="text-xs font-bold">{error}</p>
                    <button
                      onClick={fetchWords}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold active:scale-95 cursor-pointer"
                    >
                      Thử lại
                    </button>
                  </div>
                ) : words.length === 0 ? (
                  <div className="p-8 md:p-12 text-center bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)] flex items-center justify-center mx-auto">
                      {searchKeyword ? <Search className="h-7 w-7" aria-hidden="true" /> : <ClipboardList className="h-7 w-7" aria-hidden="true" />}
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                      <h3 className="text-sm md:text-base font-bold text-[var(--text-primary)]">
                        {searchKeyword
                          ? 'Không tìm thấy từ vựng nào'
                          : 'Thư mục này chưa có từ vựng'}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {searchKeyword
                          ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ bộ lọc trạng thái.'
                          : 'Thêm từ đầu tiên vào thư mục này bằng cách gõ tay hoặc nhập nhanh hàng loạt từ file Excel!'}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2.5 pt-2 flex-wrap">
                      {searchKeyword || statusFilter !== 'all' ? (
                        <button
                          onClick={() => {
                            setSearchKeyword('');
                            setStatusFilter('all');
                          }}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                          <span>Xóa tìm kiếm và bộ lọc</span>
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setWordToEdit(null);
                              setIsWordModalOpen(true);
                            }}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            aria-label="Thêm từ mới vào thư mục"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Thêm từ mới</span>
                          </button>
                          <button
                            onClick={() => setIsPasteModalOpen(true)}
                            className="px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            aria-label="Dán danh sách vào thư mục"
                          >
                            <ClipboardList className="h-4 w-4" />
                            <span>Dán danh sách</span>
                          </button>
                          <button
                            onClick={() => setIsExcelModalOpen(true)}
                            className="px-4 py-2 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text-primary)] transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            aria-label="Nhập Excel vào thư mục"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                            <span>Nhập Excel</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {displayedWords.map((item) => {
                      const isWordRevealed = !!revealedMap[`${item.id}_word`];
                      const isMeaningRevealed = !!revealedMap[`${item.id}_meaning`];
                      const isSynonymsRevealed = !!revealedMap[`${item.id}_synonyms`];
                      const isAntonymsRevealed = !!revealedMap[`${item.id}_antonyms`];

                      const showTargetWord = visibility.showWord || isWordRevealed;
                      const showMeaning = visibility.showMeaning || isMeaningRevealed;
                      const showSynonyms = visibility.showSynonyms || isSynonymsRevealed;
                      const showAntonyms = visibility.showAntonyms || isAntonymsRevealed;

                      const meaningText = getWordMeaning(item);
                      const hasMeaning = Boolean(meaningText);
                      const hasSynonyms = Boolean(item.synonyms && item.synonyms.trim());
                      const hasAntonyms = Boolean(item.antonyms && item.antonyms.trim());

                      return (
                        <div
                          key={item.id}
                          className={`group space-y-2 rounded-xl border border-l-[3px] border-[var(--border)] bg-[var(--bg-card)] p-3.5 transition-shadow hover:shadow-[var(--shadow-md)] ${item.status === 'mastered' ? 'border-l-emerald-500' : item.status === 'learning' ? 'border-l-amber-400' : 'border-l-[var(--brand)]'}`}
                        >
                          {/* Hàng 1: Từ, Phát âm, Từ loại, Trạng thái học và Icon thao tác */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              {/* Nút loa phát âm (luôn nghe được ngay cả khi từ bị che) */}
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await speakText(item.word, item.language || currentLanguage);
                                  if (res.message && !res.hasNativeVoice) {
                                    toast.error(res.message);
                                  }
                                }}
                                className="h-7 w-7 rounded-full bg-[var(--brand-light)] text-[var(--brand-text)] flex items-center justify-center transition-all shrink-0 cursor-pointer hover:brightness-95 active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
                                title="Nghe phát âm"
                                aria-label="Nghe phát âm"
                              >
                                <Volume2 className="h-4 w-4" />
                              </button>

                              {/* Từ vựng hoặc Nút xem từ khi bị che */}
                              {showTargetWord ? (
                                <div className="inline-flex items-center gap-2 flex-wrap min-w-0">
                                  <span className="text-base font-extrabold tracking-tight text-[var(--text-primary)] break-words">
                                    {item.word}
                                  </span>

                                  {!visibility.showWord && (
                                    <button
                                      type="button"
                                      onClick={() => toggleReveal(item.id, 'word')}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 font-semibold border border-indigo-200 dark:border-indigo-800 transition-all cursor-pointer"
                                      title="Che lại từ vựng"
                                      aria-label="Che lại từ vựng"
                                    >
                                      <EyeOff className="h-3 w-3" />
                                      <span>Che</span>
                                    </button>
                                  )}

                                  {/* Cách đọc / Phiên âm chính (IPA / Pinyin / Kana / Romaji / Thai) */}
                                  {getPrimaryReading(item) && (
                                    <span className="text-sm font-medium text-[var(--text-muted)]">
                                      {getPrimaryReading(item)}
                                    </span>
                                  )}

                                  {/* Loại từ (POS) */}
                                  {/* "khác" says nothing about the word */}
                                  {item.partOfSpeech && !['khác', 'other'].includes(item.partOfSpeech.toLowerCase()) && (
                                    <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                                      {item.partOfSpeech}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => toggleReveal(item.id, 'word')}
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-dashed border-indigo-300 dark:border-indigo-700/60 text-xs font-bold transition-all active:scale-95 cursor-pointer"
                                  title="Bấm để xem từ vựng"
                                  aria-label="Xem từ vựng"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Xem {currentLangInfo.name.toLowerCase()}</span>
                                </button>
                              )}
                            </div>

                            {/* Nhóm nút thao tác: Sửa, Chuyển thư mục, Xóa dạng icon kèm tooltip */}
                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setWordToEdit(item);
                                  setIsWordModalOpen(true);
                                }}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)] hover:text-[var(--brand-text)] hover:bg-[var(--bg-subtle)] transition-all cursor-pointer"
                                title="Chỉnh sửa từ vựng"
                                aria-label="Chỉnh sửa từ vựng"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setWordToMove(item);
                                  setIsMoveModalOpen(true);
                                }}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)] hover:text-[var(--brand-text)] hover:bg-[var(--bg-subtle)] transition-all cursor-pointer"
                                title="Chuyển sang thư mục khác"
                                aria-label="Chuyển thư mục"
                              >
                                <FolderOpen className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteWord(item)}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-xs text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-all cursor-pointer"
                                title="Xóa từ vựng"
                                aria-label="Xóa từ vựng"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Hàng 2: Nghĩa tiếng Việt (Dễ đọc, giữ kích thước ổn định, hiển thị đúng trạng thái) */}
                          <div className="flex items-center">
                            {!hasMeaning ? (
                              /* Chỉ hiện "Chưa có nghĩa" khi thực sự thiếu sau khi kiểm tra các trường tương thích */
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                                  Chưa có nghĩa
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWordToEdit(item);
                                    setIsWordModalOpen(true);
                                  }}
                                  className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                                  title="Tự nhập nghĩa tiếng Việt cho từ này"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>Thêm nghĩa</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWordForAiMeaning(item);
                                    setIsAiMeaningModalOpen(true);
                                  }}
                                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
                                  title="Yêu cầu AI gợi ý nghĩa tiếng Việt và xác nhận trước khi lưu"
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>Gợi ý nghĩa</span>
                                </button>
                              </div>
                            ) : showMeaning ? (
                              /* Có nghĩa và đang bật "Hiện nghĩa tiếng Việt" -> hiển thị ngay dưới từ */
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-semibold text-[var(--brand-text)] leading-snug break-words">
                                  {meaningText}
                                </p>
                                {!visibility.showMeaning && (
                                  <button
                                    type="button"
                                    onClick={() => toggleReveal(item.id, 'meaning')}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 border border-amber-200 dark:border-amber-800 transition-all cursor-pointer"
                                    title="Che lại nghĩa tiếng Việt"
                                    aria-label="Che lại nghĩa tiếng Việt"
                                  >
                                    <EyeOff className="h-3 w-3" />
                                    <span>Che</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              /* Nghĩa có dữ liệu nhưng đang bị che: Hiển thị trạng thái che và nút "Xem đáp án", KHÔNG ghi "Chưa có nghĩa" */
                              <button
                                type="button"
                                onClick={() => toggleReveal(item.id, 'meaning')}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-dashed border-amber-300 dark:border-amber-700/60 text-xs font-bold transition-all active:scale-95 cursor-pointer"
                                title="Bấm để xem đáp án nghĩa tiếng Việt"
                                aria-label="Xem đáp án nghĩa tiếng Việt"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Xem đáp án</span>
                              </button>
                            )}
                          </div>

                          {/* Hàng 3: Đồng nghĩa & Trái nghĩa (CHỈ HIỂN THỊ KHI CÓ DỮ LIỆU) */}
                          {(hasSynonyms || hasAntonyms) && (
                            <div className="flex flex-col gap-1.5 text-xs">
                              {/* Đồng nghĩa */}
                              {hasSynonyms && (
                                <div className="flex items-start gap-1.5 flex-wrap">
                                  <strong className="text-emerald-600 font-bold text-[11px] mt-0.5">Đồng nghĩa:</strong>
                                  {showSynonyms ? (
                                    <div className="flex items-center flex-wrap gap-1.5 flex-1">
                                      {item.synonyms?.split(/[=,;]+/).map(s => s.trim()).filter(Boolean).map((syn, idx) => (
                                        <span key={idx} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 rounded font-medium border border-emerald-100 dark:border-emerald-800/30 break-words text-[11px]">{syn}</span>
                                      ))}
                                      {!visibility.showSynonyms && (
                                        <button
                                          type="button"
                                          onClick={() => toggleReveal(item.id, 'synonyms')}
                                          className="text-[10px] px-1.5 py-0.5 rounded text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer border border-transparent hover:border-emerald-200"
                                          title="Che lại đồng nghĩa"
                                          aria-label="Che lại đồng nghĩa"
                                        >
                                          Che
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => toggleReveal(item.id, 'synonyms')}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-dashed border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer"
                                      title="Xem đáp án từ đồng nghĩa"
                                      aria-label="Xem từ đồng nghĩa"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>Xem đáp án</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Trái nghĩa */}
                              {hasAntonyms && (
                                <div className="flex items-start gap-1.5 flex-wrap">
                                  <strong className="text-rose-500 font-bold text-[11px] mt-0.5">Trái nghĩa:</strong>
                                  {showAntonyms ? (
                                    <div className="flex items-center flex-wrap gap-1.5 flex-1">
                                      {item.antonyms?.split(/[=,;]+/).map(a => a.trim()).filter(Boolean).map((ant, idx) => (
                                        <span key={idx} className="px-2 py-0.5 bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300 rounded font-medium border border-rose-100 dark:border-rose-800/30 break-words text-[11px]">{ant}</span>
                                      ))}
                                      {!visibility.showAntonyms && (
                                        <button
                                          type="button"
                                          onClick={() => toggleReveal(item.id, 'antonyms')}
                                          className="text-[10px] px-1.5 py-0.5 rounded text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer border border-transparent hover:border-rose-200"
                                          title="Che lại trái nghĩa"
                                          aria-label="Che lại trái nghĩa"
                                        >
                                          Che
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => toggleReveal(item.id, 'antonyms')}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-dashed border-rose-300 dark:border-rose-700 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer"
                                      title="Xem đáp án từ trái nghĩa"
                                      aria-label="Xem từ trái nghĩa"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>Xem đáp án</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Hàng 4: Ví dụ câu (CHỈ HIỂN THỊ KHI CÓ DỮ LIỆU) */}
                          {item.example && (
                            <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] px-3 py-2 rounded-lg space-y-0.5">
                              <p className="italic font-sans">
                                <span className="font-semibold not-italic text-[var(--brand-text)] mr-1.5">Ví dụ:</span>
                                &quot;{item.example}&quot;
                              </p>
                              {item.exampleTranslation && (
                                <p className="text-[11px] text-[var(--text-muted)] pl-5">
                                  ↳ {item.exampleTranslation}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Hàng 5: Footer (Ngày học gần nhất lấy từ lịch sử thật; chưa học thì ghi "Chưa học") */}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                            <div className="flex items-center gap-2 flex-wrap">
                              {selectedFolderId === 'all' && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-text)] bg-[var(--brand-light)] px-2.5 py-0.5 rounded-full">
                                  <FolderOpen className="h-3.5 w-3.5" />
                                  <span>{item.folderId ? item.listName : 'Chưa phân loại'}</span>
                                </span>
                              )}
                              {item.notes && (
                                <span className="italic truncate max-w-[200px] sm:max-w-xs">
                                  Ghi chú: {item.notes}
                                </span>
                              )}
                            </div>
                            {/* a word never studied has nothing to be due for */}
                            {item.lastReviewedAt ? (
                              <span className="flex items-center gap-2 text-xs">
                                {item.nextReviewAt && new Date(item.nextReviewAt).getTime() <= openedAt && (
                                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">Đến hạn ôn</span>
                                )}
                                Lần học cuối: {new Date(item.lastReviewedAt).toLocaleDateString('vi-VN')}
                              </span>
                            ) : (
                              <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-xs font-bold text-[var(--brand-text)]">Từ mới</span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* a short list leaves the page bare: the next word can be added right beside the others */}
                    {words.length <= 5 && !searchKeyword && statusFilter === 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          setWordToEdit(null);
                          setIsWordModalOpen(true);
                        }}
                        className="flex min-h-32 flex-col items-center justify-center gap-2 self-stretch rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--bg-card)]/70 text-sm font-bold text-[var(--text-secondary)] transition-colors cursor-pointer hover:border-[var(--brand)] hover:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                      >
                        <Plus className="h-5 w-5" aria-hidden="true" />
                        Thêm một từ nữa
                      </button>
                    )}

                    {/* Phân trang / Tải thêm khi danh sách từ dài */}
                    {words.length > visibleCount && (
                      <div className="col-span-full pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + 30)}
                          className="px-5 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] hover:border-blue-400 text-xs font-bold text-[var(--text-primary)] hover:text-blue-600 transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          Xem thêm {Math.min(30, words.length - visibleCount)} từ (Đang hiện {displayedWords.length}/{words.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisibleCount(words.length)}
                          className="text-xs font-semibold text-[var(--text-muted)] hover:text-blue-600 underline cursor-pointer"
                        >
                          Hiện toàn bộ {words.length} từ
                        </button>
                      </div>
                    )}
                  </div>
                )}
    </>
  );
}
