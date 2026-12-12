"use client";

import React, { useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { Select } from '@/components/ui/Select';
import { lookupYoutubeForAdmin } from '@/lib/holidayThemes2027';
import { libraryApi } from '@/lib/libraryApi';
import { LEVELS, clock, parseDuration, type ManagedVideo } from '@/lib/listening/library';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { focusRing } from '../dictation/PracticeParts';

const input = `w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none ${focusRing}`;
const label = 'mb-1 block text-xs font-bold text-[var(--text-primary)]';

/** Adds a YouTube video to the library, or edits one (a ready-made video is saved as a change that replaces it). */
export function LibraryVideoForm({ video, existingIds, onClose, onSaved }: { video: ManagedVideo | null; existingIds: Set<string>; onClose: () => void; onSaved: () => void }) {
  const [link, setLink] = useState(video ? `https://youtu.be/${video.id}` : '');
  const [title, setTitle] = useState(video?.title ?? '');
  const [series, setSeries] = useState(video?.series ?? '');
  const [level, setLevel] = useState<string>(video?.level ?? 'B1');
  const [duration, setDuration] = useState(video?.seconds ? clock(video.seconds) : '');
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  const id = video?.id ?? extractYouTubeId(link.trim());

  const check = async () => {
    setChecking(true);
    try {
      const found = await lookupYoutubeForAdmin(link.trim());
      setTitle((t) => t || found.title);
      setSeries((s) => s || found.author);
      toast.success('Video hợp lệ, đã điền tên và kênh.');
    } catch (e) {
      toast.error(errorMessage(e, 'Không kiểm tra được video này.'));
    } finally {
      setChecking(false);
    }
  };

  const save = async () => {
    if (!id) return toast.error('Link YouTube chưa đúng.');
    if (!video && existingIds.has(id)) return toast.error('Video này đã có trong kho.');
    if (!title.trim()) return toast.error('Chưa đặt tên video.');
    setSaving(true);
    try {
      await libraryApi.saveLibraryVideo(id, { title: title.trim(), series: series.trim(), level, seconds: parseDuration(duration), hidden: video?.hidden ?? false });
      toast.success(video ? 'Đã lưu video.' : 'Đã thêm video.');
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, 'Không lưu được.'));
      setSaving(false);
    }
  };

  return (
    <ModalDialog isOpen onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[var(--text-primary)]">{video ? 'Sửa video' : 'Thêm video vào kho'}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className={`rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}><X className="h-4 w-4" /></button>
        </div>
        <div>
          <span className={label}>Link YouTube</span>
          <div className="flex gap-2">
            <input className={input} value={link} disabled={!!video} placeholder="https://www.youtube.com/watch?v=..." onChange={(e) => setLink(e.target.value)} />
            {!video && (
              <button type="button" disabled={!id || checking} onClick={check} className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 ${focusRing}`}>
                {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Kiểm tra
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Video cần cho phép nhúng và có phụ đề tiếng Anh có dấu câu, nếu không sẽ không cắt câu được.</p>
        </div>
        <div><span className={label}>Tên video</span><input className={input} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2"><span className={label}>Nguồn / kênh</span><input className={input} maxLength={100} value={series} onChange={(e) => setSeries(e.target.value)} /></div>
          <div><span className={label}>Trình độ</span><Select value={level} onChange={(v) => setLevel(String(v))} options={LEVELS.map((l) => ({ value: l, label: l }))} /></div>
        </div>
        <div><span className={label}>Thời lượng (phút:giây, không bắt buộc)</span><input className={input} placeholder="4:17" value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`min-h-10 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>Hủy</button>
          <button type="button" disabled={saving} onClick={save} className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-[var(--text-inverse)] disabled:opacity-50 ${focusRing}`}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu</button>
        </div>
      </div>
    </ModalDialog>
  );
}
