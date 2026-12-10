"use client";

import React from 'react';
import type { VocabularyFolder } from '@/lib/myVocabApi';
import type { getLanguageInfo, SupportedLanguage } from '@/lib/languages';
import type { ColumnMapping, ParsedExcelRow } from '@/lib/excelHelper';
import { Select } from '@/components/ui/Select';
import type { ImportStep, DuplicateStrategy } from './importTypes';

export interface ConfigureStepProps {
  importLanguage: SupportedLanguage;
  sheetNames: string[];
  activeSheet: string;
  targetType: 'existing' | 'new';
  targetFolderId: number | null;
  newFolderName: string;
  headers: string[];
  mapping: ColumnMapping;
  parsedRows: ParsedExcelRow[];
  duplicateStrategy: DuplicateStrategy;
  autoEnrich: boolean;
  aiSuggestMeaning: boolean;
  isAiProcessing: boolean;
  aiProgress: { current: number; total: number } | null;
  compatibleFolders: VocabularyFolder[];
  langInfo: ReturnType<typeof getLanguageInfo>;
  setStep: (step: ImportStep) => void;
  setTargetType: (value: 'existing' | 'new') => void;
  setTargetFolderId: (value: number | null) => void;
  setNewFolderName: (value: string) => void;
  setDuplicateStrategy: (value: DuplicateStrategy) => void;
  setAutoEnrich: (value: boolean) => void;
  setAiSuggestMeaning: (value: boolean) => void;
  handleSheetSwitch: (sheetName: string) => void;
  handleMappingChange: (field: keyof ColumnMapping, columnIndex: number) => void;
  runAiEnrichmentAndSuggestions: () => Promise<void>;
}

export function ConfigureStep({
  importLanguage,
  sheetNames,
  activeSheet,
  targetType,
  targetFolderId,
  newFolderName,
  headers,
  mapping,
  parsedRows,
  duplicateStrategy,
  autoEnrich,
  aiSuggestMeaning,
  isAiProcessing,
  aiProgress,
  compatibleFolders,
  langInfo,
  setStep,
  setTargetType,
  setTargetFolderId,
  setNewFolderName,
  setDuplicateStrategy,
  setAutoEnrich,
  setAiSuggestMeaning,
  handleSheetSwitch,
  handleMappingChange,
  runAiEnrichmentAndSuggestions,
}: ConfigureStepProps) {
  return (
        <div className="space-y-5">
          {/* Sheet & Target Folder bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)]">
            {/* Sheet Selector */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                Chọn trang tính (Sheet)
              </label>
              <Select
                value={activeSheet}
                onChange={(val) => handleSheetSwitch(val)}
                options={sheetNames.map((name) => ({
                  value: name,
                  label: `📄 ${name}`
                }))}
                className="w-full text-xs md:text-sm font-medium"
              />
            </div>

            {/* Target Folder */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                Lưu vào thư mục nào? ({langInfo.name})
              </label>
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setTargetType('existing')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    targetType === 'existing'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border)]'
                  }`}
                >
                  Thư mục hiện có
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('new')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    targetType === 'new'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border)]'
                  }`}
                >
                  + Tạo thư mục mới
                </button>
              </div>

              {targetType === 'existing' ? (
                <Select
                  value={targetFolderId ?? ''}
                  onChange={(val) => setTargetFolderId(val ? Number(val) : null)}
                  options={[
                    { value: '', label: '📁 Danh sách chung (Chưa phân loại)' },
                    ...compatibleFolders.map((f) => ({
                      value: f.id,
                      label: `📁 ${f.name} (${f.wordCount} từ)`
                    }))
                  ]}
                  className="w-full text-xs md:text-sm font-medium"
                />
              ) : (
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={`Nhập tên thư mục mới (ví dụ: Từ mới ${langInfo.name})...`}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs md:text-sm font-medium focus:ring-2 focus:ring-indigo-500/30"
                />
              )}
            </div>
          </div>

          {/* Column Mapping Selectors */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                Ánh xạ cột dữ liệu ({langInfo.name})
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Khớp {parsedRows.length} dòng
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {/* Word Mapping */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  {langInfo.wordLabel} <span className="text-rose-500">*</span>
                </span>
                <Select
                  value={mapping.word}
                  onChange={(val) => handleMappingChange('word', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Meaning Mapping */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Nghĩa tiếng Việt
                </span>
                <Select
                  value={mapping.meaning}
                  onChange={(val) => handleMappingChange('meaning', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Language-Specific Reading Columns */}
              {importLanguage === 'zh' && (
                <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                    Phiên âm Pinyin
                  </span>
                  <Select
                  value={mapping.pinyin}
                  onChange={(val) => handleMappingChange('pinyin', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                </div>
              )}

              {importLanguage === 'ja' && (
                <>
                  <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                    <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                      Cách đọc Kana
                    </span>
                    <Select
                  value={mapping.kana}
                  onChange={(val) => handleMappingChange('kana', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                  </div>
                  <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                    <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                      Phiên âm Romaji
                    </span>
                    <Select
                  value={mapping.romaji}
                  onChange={(val) => handleMappingChange('romaji', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                  </div>
                </>
              )}

              {importLanguage === 'ko' && (
                <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                    Phiên âm Romaja
                  </span>
                  <Select
                  value={mapping.romaja}
                  onChange={(val) => handleMappingChange('romaja', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                </div>
              )}

              {importLanguage === 'th' && (
                <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                    Cách đọc tiếng Thái
                  </span>
                  <Select
                  value={mapping.thaiReading}
                  onChange={(val) => handleMappingChange('thaiReading', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                </div>
              )}

              {importLanguage === 'en' && (
                <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                  <span className="font-bold text-[var(--text-primary)] text-[11px]">
                    Phiên âm IPA
                  </span>
                  <Select
                  value={mapping.ipa}
                  onChange={(val) => handleMappingChange('ipa', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
                </div>
              )}

              {/* General Reading */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Cách đọc chung (Reading)
                </span>
                <Select
                  value={mapping.reading}
                  onChange={(val) => handleMappingChange('reading', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* POS Mapping */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Từ loại (POS)
                </span>
                <Select
                  value={mapping.partOfSpeech}
                  onChange={(val) => handleMappingChange('partOfSpeech', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Example */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Câu ví dụ
                </span>
                <Select
                  value={mapping.example}
                  onChange={(val) => handleMappingChange('example', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Example Translation */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Bản dịch ví dụ
                </span>
                <Select
                  value={mapping.exampleTranslation}
                  onChange={(val) => handleMappingChange('exampleTranslation', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Synonyms */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Đồng nghĩa
                </span>
                <Select
                  value={mapping.synonyms}
                  onChange={(val) => handleMappingChange('synonyms', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Antonyms */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Trái nghĩa
                </span>
                <Select
                  value={mapping.antonyms}
                  onChange={(val) => handleMappingChange('antonyms', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Notes */}
              <div className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] text-[11px]">
                  Ghi chú
                </span>
                <Select
                  value={mapping.notes}
                  onChange={(val) => handleMappingChange('notes', Number(val))}
                  options={[
                    { value: -1, label: '-- Bỏ qua --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>

              {/* Folder */}
              <div className="p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-1">
                <span className="font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                  📁 Cột Thư mục (nếu có)
                </span>
                <Select
                  value={mapping.folder}
                  onChange={(val) => handleMappingChange('folder', Number(val))}
                  options={[
                    { value: -1, label: '-- Dùng thư mục chọn ở trên --' },
                    ...headers.map((h, i) => ({
                      value: i,
                      label: `Cột ${i + 1}: ${h || `Cột ${i + 1}`}`
                    }))
                  ]}
                  className="w-full text-xs"
                />
              </div>
            </div>
          </div>


          {/* Advanced AI & Duplicate Strategy Options */}
          <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] space-y-3">
            <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
              Tùy chọn xử lý & Bổ sung thông minh
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* AI Auto-enrich toggle */}
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoEnrich}
                  onChange={(e) => setAutoEnrich(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <div className="text-xs space-y-0.5">
                  <span className="font-bold text-[var(--text-primary)] flex items-center gap-1">
                    <span>✨</span>
                    <span>Tự bổ sung từ loại, đồng nghĩa, trái nghĩa còn thiếu</span>
                  </span>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Sử dụng từ điển AI backend, không ghi đè dữ liệu có sẵn trong Excel.
                  </p>
                </div>
              </label>

              {/* AI Suggest Meaning toggle */}
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiSuggestMeaning}
                  onChange={(e) => setAiSuggestMeaning(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <div className="text-xs space-y-0.5">
                  <span className="font-bold text-[var(--text-primary)] flex items-center gap-1">
                    <span>🤖</span>
                    <span>AI gợi ý nghĩa tiếng Việt cho các hàng thiếu nghĩa</span>
                  </span>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Tự động tra cứu và điền nghĩa tiếng Việt nếu ô trong file Excel bị để trống.
                  </p>
                </div>
              </label>
            </div>

            {/* Duplicate Word Handling Strategy */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                Xử lý khi từ đã tồn tại trong thư mục:
              </label>
              <div className="flex flex-wrap gap-2 text-xs">
                {([
                  { id: 'skip', label: 'Bỏ qua từ trùng (Giữ nguyên từ cũ)' },
                  { id: 'update', label: 'Cập nhật nội dung mới từ Excel' },
                  { id: 'keep_both', label: 'Giữ cả hai (Lưu thêm bản ghi mới)' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDuplicateStrategy(opt.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                      duplicateStrategy === opt.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Progress bar during AI processing */}
          {isAiProcessing && aiProgress && (
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-600 space-y-1.5">
              <div className="flex items-center justify-between font-bold">
                <span>⚡ AI đang tra cứu và bổ sung dữ liệu...</span>
                <span>
                  {aiProgress.current} / {aiProgress.total} từ
                </span>
              </div>
              <div className="w-full h-1.5 bg-blue-200 dark:bg-blue-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${(aiProgress.current / aiProgress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep('upload')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              ← Chọn file khác
            </button>
            <button
              type="button"
              onClick={async () => {
                if (autoEnrich || aiSuggestMeaning) {
                  await runAiEnrichmentAndSuggestions();
                }
                setStep('preview');
              }}
              disabled={isAiProcessing}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 transition-all flex items-center gap-2"
            >
              {isAiProcessing ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Đang xử lý AI...</span>
                </>
              ) : (
                <span>Xem trước bảng dữ liệu →</span>
              )}
            </button>
          </div>
        </div>
  );
}
