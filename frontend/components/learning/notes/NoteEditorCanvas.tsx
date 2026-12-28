"use client";

import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { StudyNote } from '@/lib/notesApi';
import type { NoteCategory } from '@/lib/notesFilter';
import { toast } from '@/lib/toastStore';
import { useT } from '@/lib/i18n/useT';
import {
  DRAWERS,
  QUICK_TEMPLATES,
  type BlockKind,
  type NoteDoc,
  type QuickTemplate,
  type StructuredBlockItem,
} from './noteDoc';
import { focusRing } from './noteStyle';
import { StructuredBlock } from './StructuredBlock';

interface NoteEditorCanvasProps {
  note: StudyNote | null;
  doc: NoteDoc | null;
  category: NoteCategory;
  saveStatus: 'saved' | 'saving';
  onChangeDoc: (updater: (prev: NoteDoc) => NoteDoc) => void;
  onChangeCategory: (cat: NoteCategory) => void;
  onDelete: () => void;
  onReviewCard: () => void;
  onJumpSource?: () => void;
  onBackMobile: () => void;
  onCreateBlank: () => void;
  onApplyTemplate?: (tpl: QuickTemplate) => void;
}

export function NoteEditorCanvas({
  note,
  doc,
  category,
  saveStatus,
  onChangeDoc,
  onChangeCategory,
  onDelete,
  onReviewCard,
  onJumpSource,
  onBackMobile,
  onCreateBlank,
  onApplyTemplate,
}: NoteEditorCanvasProps) {
  const t = useT();
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [copied, setCopied] = useState(false);

  if (!note || !doc) {
    return (
      <main className="hidden flex-1 flex-col items-center justify-center bg-white p-8 text-center md:flex">
        <div className="w-full max-w-xl space-y-4">
          <div className="space-y-1.5">
            <p className="text-[18px] font-bold text-zinc-900">{t('Chọn một trang để bắt đầu viết')}</p>
            <p className="mx-auto max-w-md text-[14px] leading-relaxed text-zinc-500">
              {t('Ghi chú ngắn gọn bẫy ngữ pháp, collocation và ví dụ phát âm để ôn nhanh trước khi thi.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateBlank}
            className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-5 text-[14px] font-bold text-white transition-colors hover:bg-rose-700 ${focusRing}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('Tạo trang ghi chú mới')}
          </button>
          {onApplyTemplate && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 xl:flex-nowrap">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onApplyTemplate(tpl)}
                  className={`cursor-pointer whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[12.5px] font-medium text-zinc-600 transition-colors hover:border-rose-300 hover:bg-rose-50/50 hover:text-rose-600 ${focusRing}`}
                >
                  + {t(tpl.label)}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    );
  }

  const addBlock = (kind: BlockKind) => {
    const next: StructuredBlockItem = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      text: '',
    };
    onChangeDoc((prev) => ({ ...prev, blocks: [...prev.blocks, next] }));
  };

  const submitTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tagDraft.trim().replace(/^#+/, '').toLowerCase();
    if (!clean) {
      setAddingTag(false);
      return;
    }
    onChangeDoc((prev) => ({
      ...prev,
      tags: prev.tags.includes(clean) ? prev.tags : [...prev.tags, clean],
    }));
    setTagDraft('');
    setAddingTag(false);
  };

  const copyPlain = async () => {
    const parts = [
      doc.title,
      ...doc.blocks.map((b) => b.text),
      doc.body,
    ].filter((s) => s.trim());
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      toast.success(t('Đã sao chép nội dung ghi chú'));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t('Không sao chép được nội dung.'));
    }
  };

  const showSourceBadge =
    Boolean(note.targetId && note.targetName) &&
    (note.targetType === 'video' || note.targetType === 'lesson' || note.targetType === 'vocab');

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-white">
      {/* Toolbar tối giản h-14 */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-100 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label={t('Quay lại danh sách')}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 md:hidden ${focusRing}`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <select
            aria-label={t('Chọn ngăn ghi chú')}
            value={category}
            onChange={(e) => onChangeCategory(e.target.value as NoteCategory)}
            className={`h-8 cursor-pointer rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 text-[13px] font-semibold text-zinc-700 outline-none focus:border-rose-300 ${focusRing}`}
          >
            {DRAWERS.filter((d) => d.id !== 'all').map((d) => (
              <option key={d.id} value={d.id}>
                {t(d.label)}
              </option>
            ))}
          </select>

          <span className="hidden items-center gap-1.5 text-[13px] font-medium text-zinc-400 sm:inline-flex">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                saveStatus === 'saving' ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'
              }`}
            />
            {saveStatus === 'saving' ? t('Đang lưu...') : t('Đã lưu tự động')}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeDoc((prev) => ({ ...prev, pinned: !prev.pinned }))}
            aria-pressed={doc.pinned}
            aria-label={doc.pinned ? t('Bỏ ghim') : t('Ghim trang')}
            title={doc.pinned ? t('Bỏ ghim') : t('Ghim lên đầu')}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
              doc.pinned ? 'bg-amber-50 text-amber-500' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
            } ${focusRing}`}
          >
            <Star className={`h-4 w-4 ${doc.pinned ? 'fill-amber-400' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void copyPlain()}
            aria-label={t('Sao chép ghi chú')}
            title={t('Sao chép')}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 ${focusRing}`}
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label={t('Xóa trang ghi chú')}
            title={t('Xóa trang')}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-rose-50 hover:text-rose-600 ${focusRing}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onReviewCard}
            className={`ml-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[13px] font-bold text-zinc-800 transition-colors hover:border-rose-300 hover:text-rose-600 ${focusRing}`}
          >
            <Sparkles className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
            <span className="hidden sm:inline">{t('Ôn thẻ này')}</span>
          </button>
        </div>
      </header>

      {/* Trang viết căn giữa max-w-2xl */}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(24,24,27,0.12)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[rgba(24,24,27,0.12)] [&::-webkit-scrollbar-track]:bg-transparent">
        <div className="mx-auto max-w-2xl space-y-5 px-5 py-7 sm:px-8">
          {/* Metadata: Badge liên kết bài học + #tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {showSourceBadge && (
              <button
                type="button"
                onClick={onJumpSource}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[12.5px] font-bold text-rose-600 transition-colors hover:bg-rose-100"
              >
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                <span className="max-w-[14rem] truncate">{note.targetName}</span>
              </button>
            )}

            {doc.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 text-[12.5px] font-semibold text-zinc-600"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() =>
                    onChangeDoc((prev) => ({
                      ...prev,
                      tags: prev.tags.filter((t) => t !== tag),
                    }))
                  }
                  aria-label={t('Xóa tag {tag}', { tag })}
                  className="cursor-pointer rounded-full text-zinc-400 hover:text-zinc-800"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}

            {addingTag ? (
              <form onSubmit={submitTag} className="inline-flex items-center">
                <input
                  type="text"
                  autoFocus
                  maxLength={24}
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onBlur={() => setAddingTag(false)}
                  placeholder={t('tên tag...')}
                  className="h-7 w-28 rounded-full border border-rose-300 bg-white px-3 text-[12.5px] text-zinc-800 outline-none"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingTag(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-zinc-200 px-3 py-1 text-[12.5px] font-semibold text-zinc-500 transition-colors hover:border-rose-300 hover:text-rose-600"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {t('Tag')}
              </button>
            )}
          </div>

          {/* Tiêu đề lớn 32px bold */}
          <input
            type="text"
            value={doc.title}
            maxLength={120}
            onChange={(e) => onChangeDoc((prev) => ({ ...prev, title: e.target.value }))}
            placeholder={t('Tiêu đề trang ghi chú...')}
            aria-label={t('Tiêu đề trang ghi chú')}
            className="w-full bg-transparent text-[32px] font-bold leading-tight tracking-tight text-zinc-900 outline-none placeholder:text-zinc-300"
          />

          {/* Quick Block Inserter — chỉ giữ 1 đường kẻ mảnh bên dưới */}
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 pb-3.5">
            <span className="mr-1 text-[12.5px] font-semibold text-zinc-400">{t('Chèn khối:')}</span>
            <button
              type="button"
              onClick={() => addBlock('trap')}
              className={`cursor-pointer rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-1.5 text-[12.5px] font-semibold text-zinc-700 transition-colors hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-800 ${focusRing}`}
            >
              {t('+ Bẫy hay gặp')}
            </button>
            <button
              type="button"
              onClick={() => addBlock('example')}
              className={`cursor-pointer rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-1.5 text-[12.5px] font-semibold text-zinc-700 transition-colors hover:border-rose-300 hover:bg-rose-50/50 hover:text-rose-600 ${focusRing}`}
            >
              {t('+ Ví dụ + Phát âm')}
            </button>
            <button
              type="button"
              onClick={() => addBlock('tip')}
              className={`cursor-pointer rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-1.5 text-[12.5px] font-semibold text-zinc-700 transition-colors hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-800 ${focusRing}`}
            >
              {t('+ Mẹo nghe')}
            </button>
          </div>

          {/* Structured Blocks */}
          {doc.blocks.length > 0 && (
            <div className="space-y-2.5">
              {doc.blocks.map((blk) => (
                <StructuredBlock
                  key={blk.id}
                  block={blk}
                  onChange={(text) =>
                    onChangeDoc((prev) => ({
                      ...prev,
                      blocks: prev.blocks.map((b) => (b.id === blk.id ? { ...b, text } : b)),
                    }))
                  }
                  onDelete={() =>
                    onChangeDoc((prev) => ({
                      ...prev,
                      blocks: prev.blocks.filter((b) => b.id !== blk.id),
                    }))
                  }
                />
              ))}
            </div>
          )}

          {/* Vùng viết tự do */}
          <textarea
            rows={10}
            value={doc.body}
            onChange={(e) => onChangeDoc((prev) => ({ ...prev, body: e.target.value }))}
            placeholder={t('Viết ghi chú mở rộng, giải thích ngữ cảnh hoặc câu tự đặt...')}
            aria-label={t('Nội dung ghi chú')}
            className="w-full resize-none bg-transparent text-[15.5px] leading-[1.75] text-zinc-800 outline-none placeholder:text-zinc-300"
          />
        </div>
      </div>
    </main>
  );
}
