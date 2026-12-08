"use client";

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { extractYouTubeId } from '@/lib/youtubeUtils';

/** Shows which video a pasted link really is, so a wrong link is noticed before saving. */
export function YouTubeCheck({ value }: { value: string }) {
  const id = extractYouTubeId(value);
  // the answer is kept with the id it belongs to, so an older one is never shown for a newer link
  const [found, setFound] = useState<{ id: string; title: string | null; channel: string } | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://youtu.be/${id}`)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('not found'))))
      .then(
        (data: { title: string; author_name: string }) => alive && setFound({ id, title: data.title, channel: data.author_name }),
        () => alive && setFound({ id, title: null, channel: '' }),
      );
    return () => {
      alive = false;
    };
  }, [id]);

  if (!id) {
    return <p className="text-xs text-[var(--text-muted)]">{value.trim() ? 'Đây chưa phải link YouTube hợp lệ.' : 'Không muốn video hiện công khai trên YouTube thì chọn chế độ "Không công khai".'}</p>;
  }
  const current = found?.id === id ? found : null;
  return (
    <div role="status" className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://img.youtube.com/vi/${id}/default.jpg`} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" />
      {current === null ? (
        <p className="text-xs text-[var(--text-muted)]">Đang kiểm tra link...</p>
      ) : current.title === null ? (
        <p className="flex gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /> Không đọc được video này. Có thể link sai, video bị xóa hoặc để riêng tư.
        </p>
      ) : (
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span className="truncate" title={current.title}>{current.title}</span>
          </p>
          <p className="truncate text-xs text-[var(--text-muted)]">{current.channel}</p>
        </div>
      )}
    </div>
  );
}
