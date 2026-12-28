"use client";

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { BulkImportResponse, VocabularyFolder, myVocabApi } from '@/lib/myVocabApi';
import { errorMessage } from '@/lib/errors';
import { useAuth } from '@/lib/authContext';
import {
  SupportedLanguage,
  getLanguageInfo,
} from '@/lib/languages';
import {
  readExcelFile,
  autoDetectColumns,
  parseRowsWithMapping,
  downloadSampleExcelTemplate,
  ColumnMapping,
  ParsedExcelRow,
} from '@/lib/excelHelper';
import { applyEnrichment, buildImportPayload, pasteHeaders, pasteMappingFromRows } from '@/lib/excelImportLogic';
import { ConfigureStep } from './ConfigureStep';
import { PreviewStep } from './PreviewStep';
import { DoneStep } from './DoneStep';
import type { ImportStep, DuplicateStrategy } from './importTypes';
import { ModalDialog } from '@/components/ui/ModalDialog';

interface ExcelImportModalProps {
  isOpen: boolean;
  mode?: 'excel' | 'paste';
  onClose: () => void;
  folders: VocabularyFolder[];
  activeFolderId?: number | null;
  onSuccess: (result: { folderId: number | null; count: number }) => void;
}

export function ExcelImportModal({
  isOpen,
  mode = 'excel',
  onClose,
  folders,
  activeFolderId,
  onSuccess,
}: ExcelImportModalProps) {
  const { currentLanguage } = useAuth();

  // Selected language for import
  const [importLanguage, setImportLanguage] = useState<SupportedLanguage>(() => {
    const activeFolder = folders.find((f) => f.id === activeFolderId);
    return (activeFolder?.language as SupportedLanguage) || currentLanguage || 'en';
  });

  // Step: 'upload' -> 'configure' -> 'preview' -> 'done'
  const [step, setStep] = useState<ImportStep>('upload');

  // File & Sheets
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState<string>('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [rawSheetRows, setRawSheetRows] = useState<string[][]>([]);

  // Filter folders matching import language
  const compatibleFolders = useMemo(() => {
    return folders.filter((f) => !f.language || f.language === importLanguage);
  }, [folders, importLanguage]);

  // Folder selection
  const [targetType, setTargetType] = useState<'existing' | 'new'>('existing');
  const [targetFolderId, setTargetFolderId] = useState<number | null>(() => {
    if (activeFolderId) {
      const f = folders.find((item) => item.id === activeFolderId);
      if (f && (!f.language || f.language === importLanguage)) return activeFolderId;
    }
    return compatibleFolders[0]?.id ?? null;
  });
  const [newFolderName, setNewFolderName] = useState('');

  // Column mapping
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    word: 0,
    meaning: 1,
    partOfSpeech: -1,
    reading: -1,
    ipa: -1,
    pinyin: -1,
    kana: -1,
    romaji: -1,
    romaja: -1,
    thaiReading: -1,
    example: -1,
    exampleTranslation: -1,
    synonyms: -1,
    antonyms: -1,
    folder: -1,
    notes: -1,
  });

  // Parsed rows
  const [parsedRows, setParsedRows] = useState<ParsedExcelRow[]>([]);
  const [duplicateStrategy, setDuplicateStrategy] = useState<DuplicateStrategy>('skip');

  const handleUpdateRow = <K extends keyof ParsedExcelRow>(idx: number, field: K, value: ParsedExcelRow[K]) => {
    setParsedRows((prev) => {
      const next = [...prev];
      if (next[idx]) {
        next[idx] = { ...next[idx], [field]: value };
        if (field === 'word') {
          const valid = Boolean(value && String(value).trim());
          next[idx].isValid = valid;
          next[idx].validationError = valid ? undefined : 'Thiếu từ / cụm từ (bắt buộc)';
        }
      }
      return next;
    });
  };


  // AI Options
  const [autoEnrich, setAutoEnrich] = useState(false);
  const [aiSuggestMeaning, setAiSuggestMeaning] = useState(false);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiProgress, setAiProgress] = useState<{ current: number; total: number } | null>(null);

  // Import Execution
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResponse | null>(null);

  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeFolder = useMemo(() => {
    return folders.find((f) => f.id === activeFolderId) || null;
  }, [folders, activeFolderId]);

  useEffect(() => {
    if (isOpen) {
      const folder = folders.find((f) => f.id === activeFolderId);
      const chosenLang = (folder?.language as SupportedLanguage) || currentLanguage || 'en';
      setImportLanguage(chosenLang);
      if (activeFolderId && folder) {
        setTargetType('existing');
        setTargetFolderId(activeFolderId);
      } else {
        const comp = folders.filter((f) => !f.language || f.language === chosenLang);
        setTargetFolderId(comp[0]?.id ?? null);
      }
      setStep('upload');
      setSelectedFile(null);
      setError(null);
      setImportResult(null);
    }
  }, [isOpen, activeFolderId, folders, currentLanguage]);

  const langInfo = getLanguageInfo(importLanguage);

  // 1. Handle File Upload
  const handleFileChange = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setError('Vui lòng chọn file Excel có định dạng .xlsx hoặc .xls');
      return;
    }

    setError(null);
    setSelectedFile(file);

    try {
      const data = await readExcelFile(file);
      if (!data.sheetNames || data.sheetNames.length === 0) {
        setError('File Excel không có sheet dữ liệu nào.');
        return;
      }

      setSheetNames(data.sheetNames);
      const firstSheet = data.sheetNames[0];
      setActiveSheet(firstSheet);
      processSheetData(data.sheets[firstSheet]);
      setStep('configure');
    } catch (err) {
      setError(errorMessage(err, 'Lỗi khi đọc file Excel'));
    }
  };

  const handlePasteProcess = async () => {
    if (!pastedText.trim()) {
      setError('Vui lòng nhập hoặc dán văn bản.');
      return;
    }
    setError(null);
    try {
      const { parsePastedText } = await import('@/lib/textParser');
      const rows = parsePastedText(pastedText);
      if (rows.length === 0) {
        setError('Không tìm thấy từ vựng nào trong văn bản.');
        return;
      }
      setSheetNames(['Văn bản dán']);
      setActiveSheet('Văn bản dán');
      processSheetData(rows);
      setStep('configure');
    } catch (err) {
      setError(errorMessage(err, 'Lỗi khi xử lý văn bản dán.'));
    }
  };

  const processSheetData = (rows: string[][]) => {
    setRawSheetRows(rows);
    if (!rows || rows.length === 0) {
      setHeaders([]);
      setParsedRows([]);
      return;
    }

    if (mode === 'paste') {
      // In paste mode, we assume no header by default unless it's a markdown table
      // Let's generate generic headers
      const maxCols = Math.max(...rows.map(r => r.length));
      const defaultMapping = pasteMappingFromRows(rows);
      setHeaders(pasteHeaders(maxCols, defaultMapping));
      setMapping(defaultMapping);
      const parsed = parseRowsWithMapping(rows, defaultMapping, false); // false = no header in rows
      setParsedRows(parsed);
      return;
    }

    const firstRowHeaders = rows[0] || [];
    setHeaders(firstRowHeaders);

    // Auto-detect columns for Excel
    const detected = autoDetectColumns(firstRowHeaders, rows.slice(1));
    setMapping(detected);

    // Generate initial parsed rows (true = has header)
    const parsed = parseRowsWithMapping(rows, detected, true);
    setParsedRows(parsed);
  };

  const handleSheetSwitch = (sheetName: string) => {
    if (!selectedFile) return;
    setActiveSheet(sheetName);
    readExcelFile(selectedFile).then((data) => {
      processSheetData(data.sheets[sheetName]);
    });
  };

  const handleMappingChange = (field: keyof ColumnMapping, columnIndex: number) => {
    const updated = { ...mapping, [field]: columnIndex };
    setMapping(updated);
    // pasted text has no header row: treating it as one would drop the first word
    const parsed = parseRowsWithMapping(rawSheetRows, updated, mode !== 'paste');
    setParsedRows(parsed);
  };

  // 2. AI Enrichment & Meaning Suggestions
  const runAiEnrichmentAndSuggestions = async () => {
    setIsAiProcessing(true);
    setError(null);

    const rowsCopy = [...parsedRows];
    const total = rowsCopy.length;
    setAiProgress({ current: 0, total });

    // Process in batches of 20 for responsive progress
    const batchSize = 20;
    for (let i = 0; i < rowsCopy.length; i += batchSize) {
      const slice = rowsCopy.slice(i, i + batchSize);
      const itemsToEnrich = slice.map((r) => ({
        word: r.word,
        meaning: r.meaning,
        example: r.example,
      }));

      try {
        const enriched = await myVocabApi.enrichBatch(itemsToEnrich, importLanguage);
        enriched.forEach((res) => {
          const rowIdx = i + res.index;
          if (rowsCopy[rowIdx]) {
            applyEnrichment(rowsCopy[rowIdx], res, { autoEnrich, aiSuggestMeaning });
          }
        });
      } catch {
        // Continue even if one batch fails
      }

      setAiProgress({ current: Math.min(i + batchSize, total), total });
    }

    setParsedRows(rowsCopy);
    setIsAiProcessing(false);
    setAiProgress(null);
  };

  // 3. Confirm and Execute Import
  const handleConfirmImport = async () => {
    const validRows = parsedRows.filter((r) => r.isValid && r.word.trim());
    if (validRows.length === 0) {
      setError('Không có dòng từ vựng hợp lệ nào để nhập.');
      return;
    }

    if (targetType === 'new' && !newFolderName.trim()) {
      setError('Vui lòng nhập tên cho thư mục mới.');
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const payload = buildImportPayload(validRows, { targetType, targetFolderId, newFolderName, language: importLanguage, duplicateStrategy });

      const result = await myVocabApi.bulkImport(payload);
      setImportResult(result);
      setStep('done');
    } catch (err) {
      setError(errorMessage(err, 'Lỗi khi nhập dữ liệu vào database.'));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} maxWidth="max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 md:p-5 border-b border-[var(--border)] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{mode === 'excel' ? '📊' : '📋'}</span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base md:text-lg font-bold text-[var(--text-primary)]">
                  {mode === 'excel' ? 'Nhập từ vựng từ Excel' : 'Dán danh sách từ vựng'}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                  {langInfo.flag} {langInfo.name}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {mode === 'excel'
                  ? `Hỗ trợ file .xlsx, .xls • Tự động nhận diện cột và bổ sung bằng AI cho ${langInfo.name}`
                  : `Hỗ trợ dán văn bản nhiều dòng hoặc bảng Markdown • Tự động bổ sung bằng AI cho ${langInfo.name}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadSampleExcelTemplate(importLanguage)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 transition-all"
              title={`Tải file mẫu ${langInfo.name} chuẩn`}
            >
              <span>📥</span>
              <span className="hidden sm:inline">File mẫu {langInfo.name}</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Modal Content depending on Step */}
        <div className="p-4 md:p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="text-xs p-3 rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 font-medium">
              {error}
            </div>
          )}

          {/* STEP 1: Upload File & Language Selector */}
          {step === 'upload' && (
            <div className="space-y-4 py-2">
              {/* Active Folder Direct Import Banner */}
              {activeFolder && (
                <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 text-indigo-700 dark:text-indigo-300 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-base">📂</span>
                    <div>
                      <span className="font-bold text-sm block text-[var(--text-primary)]">
                        Nhập trực tiếp vào thư mục: {activeFolder.name}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Ngôn ngữ: {langInfo.name} ({langInfo.flag}) • Hiện có {activeFolder.wordCount} từ
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                    Đang mở
                  </span>
                </div>
              )}

              {/* Upload Box or Paste Box */}
              {mode === 'excel' ? (
                <>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-[var(--border)] hover:border-indigo-500 rounded-2xl p-8 md:p-12 cursor-pointer transition-all hover:bg-indigo-500/5 group flex flex-col items-center justify-center space-y-3"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-3xl group-hover:scale-110 transition-transform">
                      📗
                    </div>
                    <div className="space-y-1 text-center">
                      <p className="text-sm md:text-base font-bold text-[var(--text-primary)]">
                        Kéo thả file Excel vào đây hoặc click để chọn file
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Hỗ trợ .xlsx hoặc .xls
                      </p>
                    </div>
                    <button
                      type="button"
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 cursor-pointer"
                    >
                      Chọn file từ máy
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx, .xls"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileChange(file);
                    }}
                  />

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-[var(--text-muted)]">
                    <span>Chưa có file mẫu cho {langInfo.name}?</span>
                    <button
                      onClick={() => downloadSampleExcelTemplate(importLanguage)}
                      className="text-indigo-600 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>⬇️</span>
                      <span>Tải file Excel mẫu {langInfo.name} (.xlsx)</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="border border-[var(--border)] rounded-2xl bg-[var(--bg-card)] overflow-hidden focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                    <textarea
                      autoFocus
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder={`Dán danh sách từ vựng vào đây...

Ví dụ 1 (Từng dòng):
ladder = stepladder (n) thang xếp
climbing (v) đang leo

Ví dụ 2 (Bảng Markdown):
| Từ vựng | Phân loại | Nghĩa |
| ladder | n | thang xếp |
| climbing | v | đang leo |`}
                      className="w-full h-64 p-4 text-sm bg-transparent outline-none resize-none font-mono"
                      spellCheck="false"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={handlePasteProcess}
                      disabled={!pastedText.trim()}
                      className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer ${
                        pastedText.trim()
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20 active:scale-95'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span>Phân tích</span>
                      <span>➡️</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Configure & Mapping */}
          {step === 'configure' && (
            <ConfigureStep
            importLanguage={importLanguage}
            sheetNames={sheetNames}
            activeSheet={activeSheet}
            targetType={targetType}
            targetFolderId={targetFolderId}
            newFolderName={newFolderName}
            headers={headers}
            mapping={mapping}
            parsedRows={parsedRows}
            duplicateStrategy={duplicateStrategy}
            autoEnrich={autoEnrich}
            aiSuggestMeaning={aiSuggestMeaning}
            isAiProcessing={isAiProcessing}
            aiProgress={aiProgress}
            compatibleFolders={compatibleFolders}
            langInfo={langInfo}
            setStep={setStep}
            setTargetType={setTargetType}
            setTargetFolderId={setTargetFolderId}
            setNewFolderName={setNewFolderName}
            setDuplicateStrategy={setDuplicateStrategy}
            setAutoEnrich={setAutoEnrich}
            setAiSuggestMeaning={setAiSuggestMeaning}
            handleSheetSwitch={handleSheetSwitch}
            handleMappingChange={handleMappingChange}
            runAiEnrichmentAndSuggestions={runAiEnrichmentAndSuggestions}
            />
          )}

          {/* STEP 3: Live Preview Table */}
          {step === 'preview' && (
            <PreviewStep
            targetType={targetType}
            targetFolderId={targetFolderId}
            newFolderName={newFolderName}
            parsedRows={parsedRows}
            compatibleFolders={compatibleFolders}
            langInfo={langInfo}
            isImporting={isImporting}
            setStep={setStep}
            handleUpdateRow={handleUpdateRow}
            handleConfirmImport={handleConfirmImport}
            />
          )}

          {/* STEP 4: Done / Summary */}
          {step === 'done' && importResult && (
            <DoneStep
            targetFolderId={targetFolderId}
            importResult={importResult}
            onClose={onClose}
            onSuccess={onSuccess}
            />
          )}
        </div>
    </ModalDialog>
  );
}
