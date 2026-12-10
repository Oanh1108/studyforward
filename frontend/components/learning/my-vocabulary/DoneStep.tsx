"use client";

import React from 'react';
import type { BulkImportResponse } from '@/lib/myVocabApi';

export interface DoneStepProps {
  targetFolderId: number | null;
  importResult: BulkImportResponse;
  onClose: () => void;
  onSuccess: (result: { folderId: number | null; count: number }) => void;
}

export function DoneStep({
  targetFolderId,
  importResult,
  onClose,
  onSuccess,
}: DoneStepProps) {
  return (
        <div className="space-y-6 py-6 text-center animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-3xl mx-auto ring-8 ring-emerald-500/5">
            🎉
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Nhập từ vựng thành công!
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Dữ liệu đã được lưu an toàn vào tài khoản của bạn.
            </p>
          </div>

          {/* Summary Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg mx-auto">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="text-[11px] font-bold text-emerald-600 uppercase">Đã thêm mới</div>
              <div className="text-2xl font-black text-emerald-600 mt-0.5">{importResult.added}</div>
            </div>
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <div className="text-[11px] font-bold text-blue-600 uppercase">Đã cập nhật</div>
              <div className="text-2xl font-black text-blue-600 mt-0.5">{importResult.updated}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <div className="text-[11px] font-bold text-amber-600 uppercase">Đã bỏ qua</div>
              <div className="text-2xl font-black text-amber-600 mt-0.5">{importResult.skipped}</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
              <div className="text-[11px] font-bold text-rose-600 uppercase">Hàng lỗi</div>
              <div className="text-2xl font-black text-rose-600 mt-0.5">{importResult.errors.length}</div>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                if (importResult) {
                  onSuccess({
                    folderId: importResult?.folderId ?? targetFolderId ?? null,
                    count: importResult.added + importResult.updated,
                  });
                }
              }}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 transition-all"
            >
              Hoàn tất & Xem danh sách từ
            </button>
          </div>
        </div>
  );
}
