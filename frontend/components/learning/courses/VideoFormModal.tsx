"use client";

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, Loader2, UploadCloud, X } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import {
  MAX_UPLOAD_BYTES, VIDEO_TYPES, emptyForm, formOf, formProblem, isOwnUpload, partLabel, type CourseVideo, type SourceKind, type VideoForm,
} from '@/lib/courses/videos';
import { Select } from '@/components/ui/Select';
import { errorMessage } from '@/lib/errors';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

const field = 'w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15';
const label = 'mb-1.5 block text-sm font-bold text-[var(--text-primary)]';
const SOURCES: { value: SourceKind; label: string }[] = [
  { value: 'youtube', label: 'Link YouTube' },
  { value: 'upload', label: 'Tải file lên' },
  { value: 'link', label: 'Link file video' },
];

/** Adds a video, or edits `video`. */
export function VideoFormModal({
  video,
  defaultTestName,
  onClose,
  onSaved,
}: {
  video: CourseVideo | null;
  defaultTestName: string;
  onClose: () => void;
  onSaved: (saved: CourseVideo) => void;
}) {
  const [form, setForm] = useState<VideoForm>(() => (video ? formOf(video) : emptyForm(defaultTestName)));
  const [uploadReady, setUploadReady] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Files sent to storage in this dialog; those not saved are removed again. */
  const uploaded = useRef<string[]>([]);
  const uploading = progress !== null;
  const set = (patch: Partial<VideoForm>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    courseVideosApi.uploadEnabled().then(setUploadReady);
  }, []);

  const close = () => {
    if (uploading || saving) return;
    uploaded.current.forEach((url) => courseVideosApi.deleteUpload(url));
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!VIDEO_TYPES.includes(file.type)) return setError('Chỉ nhận video MP4, WebM hoặc MOV.');
    if (file.size > MAX_UPLOAD_BYTES) return setError(`File lớn quá (tối đa ${MAX_UPLOAD_BYTES / 1024 / 1024} MB). Hãy đăng lên YouTube rồi dán link.`);
    setFileName(file.name);
    setProgress(0);
    try {
      const url = await courseVideosApi.upload(file, setProgress);
      uploaded.current.push(url);
      set({ fileUrl: url });
      if (!form.title.trim()) set({ title: file.name.replace(/\.[^.]+$/, '') });
    } catch (err) {
      setFileName('');
      setError(errorMessage(err, 'Không tải lên được. Có thể kho lưu đã đầy.'));
    } finally {
      setProgress(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = formProblem(form);
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    try {
      const saved = video ? await courseVideosApi.update(video.id, form) : await courseVideosApi.create(form);
      // free the storage of files that ended up unused, including the one this edit replaced
      const kept = saved.fileUrl;
      for (const url of [...uploaded.current, ...(video && isOwnUpload(video.fileUrl) ? [video.fileUrl!] : [])]) {
        if (url !== kept) courseVideosApi.deleteUpload(url);
      }
      onSaved({ ...saved, watched: video?.watched ?? false });
    } catch (err) {
      setError(errorMessage(err, 'Không lưu được video.'));
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="video-form-title" className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 id="video-form-title" className="text-lg font-extrabold text-[var(--text-primary)]">{video ? 'Sửa video' : 'Thêm video'}</h2>
            <p className="text-sm text-[var(--text-secondary)]">Video chữa đề TOEIC cho học viên.</p>
          </div>
          <button type="button" onClick={close} aria-label="Đóng" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <label className="block">
            <span className={label}>Tên video</span>
            <input className={field} value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="Chữa Part 5: từ loại và giới từ" autoFocus />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-3">
            <label className="block">
              <span className={label}>Tên đề</span>
              <input className={field} value={form.testName} maxLength={100} onChange={(e) => set({ testName: e.target.value })} placeholder="ETS 2024 Test 1" />
            </label>
            <div>
              <span className={label}>Part</span>
              <Select value={form.part} onChange={(v) => set({ part: Number(v) })} options={[0, 1, 2, 3, 4, 5, 6, 7].map((p) => ({ value: p, label: partLabel(p) }))} ariaLabel="Part" variant="filter" className="w-full" />
            </div>
          </div>
          <label className="block">
            <span className={label}>Mô tả (không bắt buộc)</span>
            <textarea className={`${field} resize-none`} rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </label>

          <div>
            <span className={label}>Nguồn video</span>
            <div role="group" aria-label="Nguồn video" className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              {SOURCES.map((s) => (
                <button key={s.value} type="button" disabled={uploading} aria-pressed={form.source === s.value} onClick={() => { set({ source: s.value }); setError(null); }} className={`min-h-9 rounded-lg px-1 text-xs font-bold sm:text-sm ${focusRing} ${form.source === s.value ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)]'}`}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {form.source === 'youtube' && (
            <label className="block">
              <span className="sr-only">Link YouTube</span>
              <input className={field} value={form.youtube} onChange={(e) => set({ youtube: e.target.value })} placeholder="https://youtu.be/..." />
              <span className="mt-1.5 block text-xs text-[var(--text-muted)]">Không muốn video hiện công khai trên YouTube thì chọn chế độ &quot;Không công khai&quot;.</span>
            </label>
          )}
          {form.source === 'link' && (
            <label className="block">
              <span className="sr-only">Link file video</span>
              <input className={field} value={form.fileUrl} onChange={(e) => set({ fileUrl: e.target.value })} placeholder="https://.../video.mp4" />
            </label>
          )}
          {form.source === 'upload' &&
            (uploadReady === false ? (
              <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                Máy chủ này chưa được nối với kho lưu video (thiếu <code>BLOB_READ_WRITE_TOKEN</code>). Tạm thời hãy dùng link YouTube.
              </p>
            ) : (
              <div>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); if (!uploading) pick(e.dataTransfer.files[0]); }}
                  className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] p-5 text-center"
                >
                  <UploadCloud className="mx-auto h-7 w-7 text-[var(--brand)]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                    Kéo thả video vào đây hoặc{' '}
                    <button type="button" disabled={uploading || !uploadReady} onClick={() => inputRef.current?.click()} className="font-bold text-[var(--brand-text)] underline disabled:opacity-50">chọn file</button>
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">MP4, WebM hoặc MOV</p>
                  <input ref={inputRef} type="file" accept={VIDEO_TYPES.join(',')} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
                  {(uploading || form.fileUrl) && (
                    <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-3 text-left">
                      <p className="flex justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                        <span className="truncate">{fileName || 'File đã tải lên'}</span>
                        <span className="shrink-0 text-[var(--brand-text)]">{uploading ? `${progress}%` : 'Xong'}</span>
                      </p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${uploading ? progress : 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
                <p className="mt-2 flex gap-2 text-xs text-[var(--text-muted)]">
                  <Info className="h-4 w-4 shrink-0" aria-hidden="true" /> Dung lượng kho có hạn (dùng chung với âm thanh đề TOEIC). Video dài nên đăng YouTube.
                </p>
              </div>
            ))}

          {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-4">
          <button type="button" onClick={close} disabled={uploading || saving} className={quietButton}>Hủy</button>
          <button type="submit" disabled={uploading || saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu
          </button>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
