"use client";

import React, { useEffect, useRef, useState } from 'react';
import { BulkImportResponse, myVocabApi } from '@/lib/myVocabApi';
import { SupportedLanguage } from '@/lib/languages';
import { errorMessage } from '@/lib/errors';

interface BulkWordPanelProps {
  folderId: number | null;
  language: SupportedLanguage;
  languageName: string;
  onClose: () => void;
  onSuccess: (result: { added: number; skipped: number; folderId: number | null }) => void;
}

type RowExtra = Partial<Omit<Awaited<ReturnType<typeof myVocabApi.enrichBatch>>[number], 'index' | 'meaning'>>;

interface Row {
  id: number;
  word: string;
  meaning: string;
  /** Reading, part of speech, example... returned by AI for this word. */
  extra: RowExtra;
  loading: boolean;
  /** True once the user typed the meaning themselves; AI must not overwrite it. */
  meaningEdited: boolean;
}

const MAX_ROWS = 100;
const START_ROWS = 3;

let nextId = 1;
const newRow = (word = '', meaning = ''): Row => ({
  id: nextId++,
  word,
  meaning,
  extra: {},
  loading: false,
  meaningEdited: !!meaning,
});

/** "word - meaning" / "word: meaning" / "word<TAB>meaning" -> [word, meaning?] */
function splitLine(line: string): [string, string | undefined] {
  const m = line.match(/^(.+?)(?:\t|\s+[-–—]\s+|\s*[:=|]\s*)(.+)$/);
  return m ? [m[1].trim(), m[2].trim()] : [line.trim(), undefined];
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-all font-sans';

export function BulkWordPanel({ folderId, language, languageName, onClose, onSuccess }: BulkWordPanelProps) {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: START_ROWS }, () => newRow()));
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(BulkImportResponse & { noMeaning: string[] }) | null>(null);

  const wordRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [focusId, setFocusId] = useState<number | null>(null);

  useEffect(() => {
    if (focusId !== null) {
      wordRefs.current[focusId]?.focus();
      setFocusId(null);
    }
  }, [focusId, rows]);

  const updateRow = (id: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addRows = (count: number, focus = true) => {
    if (rows.length >= MAX_ROWS) return;
    const toAdd = Math.min(count, MAX_ROWS - rows.length);
    const fresh = Array.from({ length: toAdd }, () => newRow());
    setRows((rs) => [...rs, ...fresh]);
    if (focus && fresh[0]) setFocusId(fresh[0].id);
  };

  const addRow = (focus = true) => addRows(1, focus);

  const removeRow = (id: number) => setRows((rs) => (rs.length <= 1 ? [newRow()] : rs.filter((r) => r.id !== id)));

  /** Only runs when the user presses the AI button on a row; nothing is filled automatically. */
  const lookup = async (row: Row) => {
    const word = row.word.trim();
    if (!word || row.loading) return;
    updateRow(row.id, { loading: true });
    try {
      const [res] = await myVocabApi.enrichBatch([{ word, meaning: row.meaningEdited ? row.meaning : undefined }], language);
      setRows((rs) =>
        rs.map((r) => {
          if (r.id !== row.id || r.word.trim().toLowerCase() !== word.toLowerCase()) return { ...r, loading: r.id === row.id ? false : r.loading };
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { index: _i, meaning, ...extra } = res ?? ({} as Partial<NonNullable<typeof res>>);
          return {
            ...r,
            loading: false,
            extra,
            meaning: r.meaningEdited ? r.meaning : meaning || r.meaning,
          };
        }),
      );
    } catch {
      updateRow(row.id, { loading: false });
    }
  };

  /** Pasting several lines into a word box turns each line into its own row. */
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, row: Row) => {
    const text = e.clipboardData.getData('text');
    if (!/\r?\n/.test(text.trim())) return;
    e.preventDefault();
    const parsed = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map(splitLine);
    const idx = rows.findIndex((r) => r.id === row.id);
    const fresh = parsed.map(([w, m]: [string, string | undefined]) => newRow(w, m || ''));
    // Replace the box pasted into if it was empty, otherwise insert below it.
    const replaceCurrent = !row.word.trim() && !row.meaning.trim();
    const base = replaceCurrent ? rows.filter((r) => r.id !== row.id) : rows;
    const at = replaceCurrent ? idx : idx + 1;
    const next = [...base.slice(0, at), ...fresh, ...base.slice(at)].slice(0, MAX_ROWS);
    setRows(next);
  };

  const filled = rows.filter((r) => r.word.trim());
  const readyCount = filled.filter((r) => r.meaning.trim()).length;
  const missingMeaningRows = filled.filter((r) => !r.meaning.trim() && !r.loading);

  const enrichAllMissing = async () => {
    if (missingMeaningRows.length === 0 || isRunning) return;
    const targetIds = new Set(missingMeaningRows.map((r) => r.id));
    setRows((rs) => rs.map((r) => (targetIds.has(r.id) ? { ...r, loading: true } : r)));
    setError(null);
    try {
      const payload = missingMeaningRows.map((r) => ({ word: r.word.trim() }));
      const results = await myVocabApi.enrichBatch(payload, language);
      const resultByWord = new Map<string, (typeof results)[number]>();
      missingMeaningRows.forEach((r, idx) => {
        if (results[idx]) resultByWord.set(r.word.trim().toLowerCase(), results[idx]);
      });
      setRows((rs) =>
        rs.map((r) => {
          if (!targetIds.has(r.id)) return r;
          const match = resultByWord.get(r.word.trim().toLowerCase());
          if (!match) return { ...r, loading: false };
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { index: _i, meaning, ...extra } = match;
          return {
            ...r,
            loading: false,
            extra,
            meaning: r.meaningEdited ? r.meaning : meaning || r.meaning,
          };
        }),
      );
    } catch {
      setRows((rs) => rs.map((r) => (targetIds.has(r.id) ? { ...r, loading: false } : r)));
      setError('Không thể gọi AI điền hàng loạt lúc này.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filled.length === 0) return;

    setIsRunning(true);
    setError(null);
    setResult(null);

    try {
      const current = rows;

      const withWord = current.filter((r) => r.word.trim());
      const ready = withWord.filter((r) => r.meaning.trim());
      const noMeaning = withWord.filter((r) => !r.meaning.trim());

      if (ready.length === 0) {
        setError('Chưa có từ nào có nghĩa. Hãy nhập nghĩa vào cột bên phải hoặc bấm ✨ AI.');
        return;
      }

      setProgress(`Đang lưu ${ready.length} từ...`);
      const res = await myVocabApi.bulkImport({
        folderId,
        language,
        items: ready.map((r) => ({ ...r.extra, word: r.word.trim(), meaning: r.meaning.trim() })),
        duplicateStrategy: 'skip',
      });

      if (res.added > 0) {
        onSuccess({ added: res.added, skipped: res.skipped, folderId: res.folderId ?? folderId });
      }
      setResult({ ...res, noMeaning: noMeaning.map((r) => r.word.trim()) });

      // Keep only rows that were not saved so the user can fix and resubmit.
      const failed = new Set([...noMeaning.map((r) => r.word.trim()), ...res.errors.map((er) => er.word)].map((w) => w.toLowerCase()));
      const rest = current.filter((r) => failed.has(r.word.trim().toLowerCase()));
      if (rest.length === 0 && res.added > 0) {
        // Everything was saved: the parent already toasts the result, so just close.
        onClose();
        return;
      }
      setRows(rest.length > 0 ? rest : Array.from({ length: START_ROWS }, () => newRow()));
    } catch (err) {
      setError(errorMessage(err, 'Không thể lưu danh sách từ vựng.'));
    } finally {
      setIsRunning(false);
      setProgress(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="p-4 md:px-6 md:py-4 space-y-3.5 overflow-y-auto flex-1">
        {error && (
          <div className="text-xs p-3 rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 font-medium">{error}</div>
        )}

        {result && (
          <div className="text-xs p-3 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 space-y-1">
            <p className="font-bold">
              Đã thêm {result.added} từ{result.skipped > 0 ? `, bỏ qua ${result.skipped} từ trùng` : ''}.
            </p>
            {result.noMeaning.length > 0 && <p>Còn thiếu nghĩa: {result.noMeaning.join(', ')}</p>}
            {result.errors.length > 0 && <p>Lỗi: {result.errors.map((er) => `${er.word} (${er.error})`).join(', ')}</p>}
          </div>
        )}

        {/* Batch Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-[var(--text-primary)]">
              Sẵn sàng lưu:{' '}
              <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                {readyCount}/{filled.length} từ
              </span>
            </span>
            {missingMeaningRows.length > 0 && (
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                • {missingMeaningRows.length} từ chưa có nghĩa
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void enrichAllMissing()}
              disabled={isRunning || missingMeaningRows.length === 0}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <span>✨</span>
              <span>AI điền {missingMeaningRows.length > 0 ? `${missingMeaningRows.length} từ thiếu nghĩa` : 'tất cả'}</span>
            </button>
            <button
              type="button"
              onClick={() => addRows(5)}
              disabled={isRunning || rows.length >= MAX_ROWS}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-muted)] border border-[var(--border)] text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              + 5 dòng
            </button>
          </div>
        </div>

        <div className="hidden sm:grid grid-cols-[1.75rem_1fr_1fr_2.25rem] gap-2.5 px-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
          <span />
          <span>{languageName}</span>
          <span>Nghĩa tiếng Việt</span>
          <span />
        </div>

        <div className="space-y-2.5">
          {rows.map((row, i) => {
            const isLast = i === rows.length - 1;
            const isReady = Boolean(row.word.trim() && row.meaning.trim());
            return (
              <div key={row.id} className="grid grid-cols-[1.75rem_1fr_2.25rem] sm:grid-cols-[1.75rem_1fr_1fr_2.25rem] gap-2.5 items-start">
                <span className={`pt-2.5 text-xs font-bold text-center tabular-nums ${isReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                  {isReady ? '✓' : i + 1}
                </span>
                <input
                  ref={(el) => {
                    wordRefs.current[row.id] = el;
                  }}
                  type="text"
                  value={row.word}
                  disabled={isRunning}
                  onChange={(e) => {
                    updateRow(row.id, { word: e.target.value });
                    setError(null);
                  }}
                  onPaste={(e) => handlePaste(e, row)}
                  placeholder={`Từ ${languageName}...`}
                  autoFocus={i === 0}
                  className={`${inputCls} font-semibold`}
                />
                <div className="relative col-start-2 sm:col-start-auto row-start-2 sm:row-start-auto col-span-1">
                  <textarea
                    rows={1}
                    value={row.meaning}
                    disabled={isRunning}
                    ref={(el) => {
                      if (el) {
                        el.style.height = 'auto';
                        el.style.height = `${el.scrollHeight}px`;
                      }
                    }}
                    onChange={(e) => updateRow(row.id, { meaning: e.target.value, meaningEdited: true })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (isLast) addRow();
                        else setFocusId(rows[i + 1].id);
                      }
                    }}
                    placeholder={row.loading ? 'AI đang tìm nghĩa...' : 'Nhập nghĩa, hoặc bấm ✨ AI'}
                    className={`${inputCls} resize-none overflow-hidden leading-snug pr-16`}
                  />
                  {row.loading ? (
                    <span className="absolute right-3 top-3 w-3.5 h-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void lookup(row)}
                      disabled={isRunning || !row.word.trim()}
                      title="Dùng AI điền nghĩa và thông tin còn thiếu cho từ này"
                      aria-label={`Dùng AI cho dòng ${i + 1}`}
                      className="absolute right-2 top-2 px-2 py-1 rounded-lg text-[11px] font-bold text-indigo-600 dark:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      ✨ AI
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  disabled={isRunning}
                  aria-label={`Xóa dòng ${i + 1}`}
                  className="w-9 h-10 rounded-xl text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => addRow()}
          disabled={isRunning || rows.length >= MAX_ROWS}
          className="w-full py-2.5 rounded-xl border-2 border-dashed border-[var(--border)] hover:border-indigo-400 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/5 transition-all cursor-pointer"
        >
          + Thêm dòng
        </button>

        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
          Mẹo: Dán nhiều dòng (hỗ trợ <code>từ - nghĩa</code>) vào ô từ để tách hàng loạt, hoặc bấm <strong>✨ AI điền</strong> để tự động bổ sung nghĩa, phiên âm, từ loại và ví dụ. Nhấn <kbd>Enter</kbd> ở ô nghĩa để sang dòng tiếp theo.
        </p>

        {progress && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-medium animate-pulse">
            <span className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <span>{progress}</span>
          </div>
        )}
      </div>

      {/* Sticky Footer */}
      <div className="flex items-center justify-end gap-2.5 px-4 md:px-6 py-3.5 border-t border-[var(--border)] bg-[var(--bg-card)] shrink-0">
        <button
          type="button"
          onClick={onClose}
          disabled={isRunning}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-all cursor-pointer"
        >
          {result ? 'Đóng' : 'Hủy'}
        </button>
        <button
          type="submit"
          disabled={isRunning || readyCount === 0}
          className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
        >
          {isRunning ? 'Đang xử lý...' : `Thêm ${readyCount || ''} từ`}
        </button>
      </div>
    </form>
  );
}
