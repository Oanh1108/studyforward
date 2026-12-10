"use client";

import React from 'react';
import type { VocabularyFolder } from '@/lib/myVocabApi';
import type { getLanguageInfo } from '@/lib/languages';
import type { ParsedExcelRow } from '@/lib/excelHelper';
import { getPrimaryReading } from '@/lib/languages';
import type { ImportStep } from './importTypes';

export interface PreviewStepProps {
  targetType: 'existing' | 'new';
  targetFolderId: number | null;
  newFolderName: string;
  parsedRows: ParsedExcelRow[];
  compatibleFolders: VocabularyFolder[];
  langInfo: ReturnType<typeof getLanguageInfo>;
  isImporting: boolean;
  setStep: (step: ImportStep) => void;
  handleUpdateRow: <K extends keyof ParsedExcelRow>(idx: number, field: K, value: ParsedExcelRow[K]) => void;
  handleConfirmImport: () => Promise<void>;
}

export function PreviewStep({
  targetType,
  targetFolderId,
  newFolderName,
  parsedRows,
  compatibleFolders,
  langInfo,
  isImporting,
  setStep,
  handleUpdateRow,
  handleConfirmImport,
}: PreviewStepProps) {
  return (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[var(--text-primary)]">
                Bảng xem trước dữ liệu ({parsedRows.length} từ)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Kiểm tra và xác nhận trước khi lưu vào cơ sở dữ liệu.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-semibold border border-emerald-500/20">
                Hợp lệ: {parsedRows.filter((r) => r.isValid).length}
              </span>
              {parsedRows.some((r) => !r.isValid) && (
                <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 font-semibold border border-rose-500/20">
                  Lỗi: {parsedRows.filter((r) => !r.isValid).length}
                </span>
              )}
            </div>
          </div>

          {/* Table Container */}
          <div className="border border-[var(--border)] rounded-xl overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-bold sticky top-0 z-10 border-b border-[var(--border)]">
                <tr>
                  <th className="p-2.5 w-10 text-center">#</th>
                  <th className="p-2.5 min-w-[140px]">Từ / cụm từ ({langInfo.name})</th>
                  <th className="p-2.5 min-w-[100px]">Từ loại</th>
                  <th className="p-2.5 min-w-[150px]">Nghĩa tiếng Việt</th>
                  <th className="p-2.5 min-w-[120px]">Đồng nghĩa</th>
                  <th className="p-2.5 min-w-[120px]">Trái nghĩa</th>
                  <th className="p-2.5 min-w-[140px]">Thư mục</th>
                  <th className="p-2.5 min-w-[110px]">{langInfo.readingLabel}</th>
                  <th className="p-2.5 min-w-[180px]">Ví dụ & Dịch</th>
                  <th className="p-2.5 min-w-[90px] text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {parsedRows.map((row, idx) => {
                  const readingVal = getPrimaryReading(row);
                  return (
                    <tr
                      key={idx}
                      className={`hover:bg-[var(--bg-subtle)] transition-colors ${
                        !row.isValid ? 'bg-rose-500/5' : ''
                      }`}
                    >
                      <td className="p-2 text-center text-[var(--text-muted)] font-mono text-[11px]">
                        {row.rowNumber}
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.word}
                          onChange={(e) => handleUpdateRow(idx, 'word', e.target.value)}
                          placeholder="Nhập từ..."
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] font-bold text-[var(--text-primary)] text-xs focus:ring-1 focus:ring-indigo-500"
                        />
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          {row.isSeparatedFromCell && (
                            <span
                              className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20"
                              title={`Tách từ: "${row.rawWordOriginal}"`}
                            >
                              ✨ Tách từ ô
                            </span>
                          )}
                          {row.needsReview && (
                            <span
                              className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20"
                              title={row.reviewReason}
                            >
                              ⚠️ Cần kiểm tra
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-2">
                        <select
                          value={row.partOfSpeech || 'khác'}
                          onChange={(e) => handleUpdateRow(idx, 'partOfSpeech', e.target.value)}
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)]"
                        >
                          <option value="noun">noun (danh từ)</option>
                          <option value="verb">verb (động từ)</option>
                          <option value="adjective">adjective (tính từ)</option>
                          <option value="adverb">adverb (trạng từ)</option>
                          <option value="preposition">preposition (giới từ)</option>
                          <option value="pronoun">pronoun (đại từ)</option>
                          <option value="conjunction">conjunction (liên từ)</option>
                          <option value="interjection">interjection (thán từ)</option>
                          <option value="phrase">phrase (cụm từ)</option>
                          <option value="khác">khác</option>
                        </select>
                        {row.isPosEnriched && (
                          <span className="text-[9px] text-indigo-500 font-bold block mt-0.5">⚡ AI</span>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.meaning}
                          onChange={(e) => handleUpdateRow(idx, 'meaning', e.target.value)}
                          placeholder="Nghĩa tiếng Việt..."
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--text-secondary)] focus:ring-1 focus:ring-indigo-500"
                        />
                        {row.isMeaningEnriched && (
                          <span className="text-[9px] text-indigo-500 font-bold block mt-0.5">⚡ AI</span>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.synonyms.join(', ')}
                          onChange={(e) =>
                            handleUpdateRow(
                              idx,
                              'synonyms',
                              e.target.value
                                .split(/[,;\n\r，、]+/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            )
                          }
                          placeholder="Đồng nghĩa..."
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--text-muted)]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.antonyms.join(', ')}
                          onChange={(e) =>
                            handleUpdateRow(
                              idx,
                              'antonyms',
                              e.target.value
                                .split(/[,;\n\r，、]+/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            )
                          }
                          placeholder="Trái nghĩa..."
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs text-[var(--text-muted)]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.folderName || ''}
                          onChange={(e) => handleUpdateRow(idx, 'folderName', e.target.value)}
                          placeholder={
                            targetType === 'existing'
                              ? (compatibleFolders.find((f) => f.id === targetFolderId)?.name || 'Chưa phân loại')
                              : (newFolderName || 'Chưa phân loại')
                          }
                          className="w-full px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-xs text-indigo-600 dark:text-indigo-400 font-medium"
                          title="Tên thư mục liên kết (giữ nguyên kể cả có dấu phẩy)"
                        />
                      </td>
                      <td className="p-2 font-mono text-[var(--text-muted)] text-[11px]">
                        {readingVal || '—'}
                        {row.isReadingEnriched && <span className="text-indigo-500 ml-1">⚡</span>}
                      </td>
                      <td className="p-2 text-[var(--text-secondary)]">
                        {row.example ? (
                          <div className="space-y-0.5">
                            <p className="italic font-sans text-[11px]">&quot;{row.example}&quot;</p>
                            {row.exampleTranslation && (
                              <p className="text-[10px] text-[var(--text-muted)]">↳ {row.exampleTranslation}</p>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {row.isValid ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                            Sẵn sàng
                          </span>
                        ) : (
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20"
                            title={row.validationError}
                          >
                            Lỗi dữ liệu
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>


          {/* Bottom bar */}
          <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => setStep('configure')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              ← Điều chỉnh lại cột
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={isImporting}
              className="px-6 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 transition-all flex items-center gap-2"
            >
              {isImporting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Đang lưu vào database...</span>
                </>
              ) : (
                <span>Xác nhận & Nhập ngay ({parsedRows.filter((r) => r.isValid).length} từ)</span>
              )}
            </button>
          </div>
        </div>
  );
}
