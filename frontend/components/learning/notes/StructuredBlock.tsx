"use client";

import React from 'react';
import { AlertTriangle, Headphones, Quote, Trash2, Volume2 } from 'lucide-react';
import { speakEnglish, type BlockKind, type StructuredBlockItem } from './noteDoc';
import { focusRing } from './noteStyle';

interface StructuredBlockProps {
  block: StructuredBlockItem;
  onChange: (text: string) => void;
  onDelete: () => void;
}

const META: Record<
  BlockKind,
  {
    label: string;
    container: string;
    badge: string;
    placeholder: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  trap: {
    label: 'Bẫy hay gặp',
    container: 'border-amber-200/80 bg-amber-50/70',
    badge: 'text-amber-800',
    placeholder: 'Ghi chú lỗi sai hoặc bẫy dễ mắc...',
    Icon: AlertTriangle,
  },
  example: {
    label: 'Ví dụ & Phát âm',
    container: 'border-zinc-200/80 bg-zinc-50',
    badge: 'text-zinc-700',
    placeholder: 'Nhập câu ví dụ tiếng Anh để nghe phát âm...',
    Icon: Quote,
  },
  tip: {
    label: 'Mẹo nghe',
    container: 'border-sky-200/80 bg-sky-50/70',
    badge: 'text-sky-800',
    placeholder: 'Ghi chú nối âm, từ khóa hoặc mẹo làm bài...',
    Icon: Headphones,
  },
};

export function StructuredBlock({ block, onChange, onDelete }: StructuredBlockProps) {
  const meta = META[block.kind];
  const Icon = meta.Icon;

  return (
    <div className={`group relative rounded-xl border px-3.5 py-2.5 transition-colors ${meta.container}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${meta.badge}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {meta.label}
        </span>

        <div className="flex items-center gap-1">
          {block.kind === 'example' && (
            <button
              type="button"
              onClick={() => speakEnglish(block.text)}
              disabled={!block.text.trim()}
              aria-label="Nghe phát âm tiếng Anh"
              title="Nghe phát âm (en-US)"
              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-rose-600 transition-colors hover:bg-rose-100/70 disabled:cursor-default disabled:opacity-35 ${focusRing}`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Xóa khối ${meta.label}`}
            title="Xóa khối"
            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-zinc-400 opacity-0 transition-opacity hover:bg-zinc-200/70 hover:text-rose-600 group-hover:opacity-100 focus-visible:opacity-100 ${focusRing}`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <textarea
        rows={Math.max(1, Math.min(5, block.text.split('\n').length))}
        value={block.text}
        onChange={(e) => onChange(e.target.value)}
        placeholder={meta.placeholder}
        className="w-full resize-none bg-transparent text-[15.5px] leading-[1.75] text-zinc-800 outline-none placeholder:text-zinc-400"
      />
    </div>
  );
}
