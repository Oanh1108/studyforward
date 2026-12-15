"use client";

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Info, Loader2, UploadCloud, X } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import {
  MAX_UPLOAD_BYTES, VIDEO_TYPES, colorOfCover, colorOfTest, coverText, driveFileId, emptyForm, formOf, formProblem, isAutoCover, isOwnUpload, partLabel, type CourseVideo, type SourceKind, type VideoForm, type VideoKind,
} from '@/lib/courses/videos';
import { Select } from '@/components/ui/Select';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { AccessField } from './AccessField';
import { CoverField } from './CoverField';
import { useAccessDraft } from './useAccessDraft';
import { drawCover } from './drawCover';
import { YouTubeCheck } from './YouTubeCheck';
import { YouTubeLength } from './YouTubeLength';

const field = 'w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15';
const label = 'mb-1.5 block text-sm font-bold text-[var(--text-primary)]';
const SOURCES: { value: SourceKind; label: string }[] = [
  { value: 'youtube', label: 'Link YouTube' },
  { value: 'upload', label: 'Tải file lên' },
  { value: 'drive', label: 'Link Drive' },
  { value: 'link', label: 'Link file video' },
];

/** Adds a video, or edits `video`. */
export function VideoFormModal({
  video,
  defaultKind = 'test',
  defaultTestName,
  onClose,
  onSaved,
}: {
  video: CourseVideo | null;
  /** The tab the admin was on. */
  defaultKind?: VideoKind;
  defaultTestName: string;
  onClose: () => void;
  onSaved: (saved: CourseVideo) => void;
}) {
  const [initial] = useState<VideoForm>(() => (video ? formOf(video) : emptyForm(defaultTestName, defaultKind)));
  const [form, setForm] = useState<VideoForm>(initial);
  const [step, setStep] = useState<1 | 2>(1);
  const [showDescription, setShowDescription] = useState(() => !!initial.description);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /** The details the current drawn cover was made from. */
  const drawnFor = useRef(JSON.stringify(coverText(initial)));
  const [uploadReady, setUploadReady] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Files sent to storage in this dialog; those not saved are removed again. */
  const uploaded = useRef<string[]>([]);
  const uploading = progress !== null;
  const access = useAccessDraft(form.testName);
  const set = (patch: Partial<VideoForm>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    courseVideosApi.uploadEnabled().then(setUploadReady);
  }, []);

  // the length is read by itself, so it is not a change the admin would lose
  const dirty = JSON.stringify({ ...form, durationSeconds: null }) !== JSON.stringify({ ...initial, durationSeconds: null });
  const discard = () => {
    uploaded.current.forEach((url) => courseVideosApi.deleteUpload(url));
    onClose();
  };
  /** Closing with changes asks first. */
  const close = () => {
    if (uploading || saving || coverBusy) return;
    if (dirty) return setConfirmDiscard(true);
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
      let payload = form;
      if (isAutoCover(form.coverUrl) && JSON.stringify(coverText(form)) !== drawnFor.current) {
        // redrawn with the colour it already has
        const color = colorOfCover(form.coverUrl) ?? colorOfTest(form.testName);
        const coverUrl = await courseVideosApi.uploadCover(await drawCover(coverText(form), color), color);
        uploaded.current.push(coverUrl);
        payload = { ...form, coverUrl };
      }
      const saved = video ? await courseVideosApi.update(video.id, payload) : await courseVideosApi.create(payload);
      // free the storage of files that ended up unused, including the one this edit replaced
      const kept = [saved.fileUrl, saved.coverUrl];
      for (const url of [...uploaded.current, video?.fileUrl, video?.coverUrl]) {
        if (url && isOwnUpload(url) && !kept.includes(url)) courseVideosApi.deleteUpload(url);
      }
      // access belongs to the playlist, which exists once the video is saved; a failure here must not undo the save
      let isPublic = saved.isPublic;
      try {
        await access.apply(saved.testName);
        isPublic = access.loadFailed ? isPublic : access.isPublic;
      } catch (err) {
        toast.error(`Đã lưu video nhưng chưa cấp được quyền xem: ${errorMessage(err, 'thử lại ở nút Cấp quyền.')}`);
      }
      onSaved({ ...saved, watched: video?.watched ?? false, isPublic });
    } catch (err) {
      setError(errorMessage(err, 'Không lưu được video.'));
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="video-form-title" className="flex max-h-[92dvh] w-full max-w-4xl flex-col rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 id="video-form-title" className="text-lg font-extrabold text-[var(--text-primary)]">{video ? 'Sửa video' : 'Thêm video'}</h2>
              <span className="rounded-full bg-[var(--brand-light)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand-text)]">
                Bước {step}/2 · {step === 1 ? 'Thông tin' : 'Quyền xem'}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              {step === 1 ? 'Video chữa đề hoặc bài giảng lý thuyết TOEIC.' : 'Chọn ai có thể xem danh sách phát này.'}
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Đóng" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <X className="h-5 w-5" />
          </button>
        </header>

        {step === 1 ? (
        <div className="grid min-h-0 gap-5 overflow-y-auto px-5 py-4 md:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-3">
          <div role="group" aria-label="Loại video" className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {([['test', 'Chữa đề'], ['theory', 'Lý thuyết']] as const).map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={form.kind === id}
                onClick={() => set({ kind: id })}
                className={`min-h-9 rounded-lg text-sm font-bold transition-colors cursor-pointer ${focusRing} ${
                  form.kind === id
                    ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <label className="block">
            <span className={label}>Tên video</span>
            <input className={field} value={form.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder={form.kind === 'theory' ? 'Mệnh đề quan hệ' : 'Chữa Part 5: từ loại và giới từ'} autoFocus />
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_9rem] gap-3">
            <label className="block">
              <span className={label}>{form.kind === 'theory' ? 'Chủ đề' : 'Tên đề'}</span>
              <input className={field} value={form.testName} maxLength={100} onChange={(e) => set({ testName: e.target.value })} placeholder={form.kind === 'theory' ? 'Ngữ pháp' : 'ETS 2024 Test 1'} />
            </label>
            <div>
              <span className={label}>Part</span>
              <Select value={form.part} onChange={(v) => set({ part: Number(v) })} options={[0, 1, 2, 3, 4, 5, 6, 7].map((p) => ({ value: p, label: partLabel(p, form.kind) }))} ariaLabel="Part" variant="filter" className="w-full" />
            </div>
          </div>
          <div>
            <span className={label}>Nguồn video</span>
            <div role="group" aria-label="Nguồn video" className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
              {SOURCES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  disabled={uploading}
                  aria-pressed={form.source === s.value}
                  onClick={() => { set({ source: s.value }); setError(null); }}
                  className={`min-h-9 rounded-lg px-1 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${focusRing} ${
                    form.source === s.value
                      ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {form.source === 'youtube' && (
            <label className="block">
              <span className="sr-only">Link YouTube</span>
              <input className={field} value={form.youtube} onChange={(e) => set({ youtube: e.target.value, durationSeconds: null })} placeholder="https://youtu.be/..." />
            </label>
          )}
          {form.source === 'youtube' && <YouTubeCheck value={form.youtube} />}
          {form.source === 'youtube' && <YouTubeLength value={form.youtube} onLength={(durationSeconds) => set({ durationSeconds })} />}
          {form.source === 'link' && (
            <label className="block">
              <span className="sr-only">Link file video</span>
              <input className={field} value={form.fileUrl} onChange={(e) => set({ fileUrl: e.target.value, durationSeconds: null })} placeholder="https://.../video.mp4" />
            </label>
          )}
          {form.source === 'drive' && (
            <label className="block">
              <span className="sr-only">Link Google Drive</span>
              <input className={field} value={form.fileUrl} onChange={(e) => set({ fileUrl: e.target.value, durationSeconds: null })} placeholder="https://drive.google.com/file/d/.../view" />
            </label>
          )}
          {(form.source === 'link' || form.source === 'drive') && driveFileId(form.fileUrl) && <p role="status" className="text-xs text-[var(--text-secondary)]">Link Google Drive: người học xem bằng trình phát của Drive. Nhớ đặt quyền chia sẻ là &quot;Bất kỳ ai có đường liên kết&quot;. Trình phát này không nhớ vị trí đang xem.</p>}
          {form.source !== 'youtube' && !driveFileId(form.fileUrl) && /^https:/i.test(form.fileUrl) && (
            <video key={form.fileUrl} src={form.fileUrl} controls preload="metadata" onLoadedMetadata={(e) => { const length = Math.round(e.currentTarget.duration); if (Number.isFinite(length) && length > 0) set({ durationSeconds: length }); }} className="max-h-32 rounded-xl bg-black" />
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

          {showDescription ? (
            <label className="block">
              <span className={label}>Mô tả</span>
              <textarea className={`${field} resize-none`} rows={2} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </label>
          ) : (
            <button type="button" onClick={() => setShowDescription(true)} className={`rounded-lg text-sm font-bold text-[var(--brand-text)] cursor-pointer ${focusRing}`}>+ Thêm mô tả</button>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          </div>

          <CoverField
            canUpload={uploadReady === true}
            value={form.coverUrl}
            youtubeId={form.source === 'youtube' ? extractYouTubeId(form.youtube) : null}
            title={form.title}
            testName={form.testName}
            part={form.part}
            kind={form.kind}
            disabled={saving}
            onChange={(coverUrl) => set({ coverUrl })}
            onDrawn={() => (drawnFor.current = JSON.stringify(coverText(form)))}
            onUploaded={(url) => uploaded.current.push(url)}
            onBusy={setCoverBusy}
          />
        </div>
        ) : (
          <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-5">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">{form.title}</p>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {form.testName} · {partLabel(form.part, form.kind)}
              </p>
            </div>
            <AccessField draft={access} disabled={saving} />
            {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] px-5 py-3">
          {confirmDiscard ? (
            <>
              <p role="alert" className="mr-auto text-sm font-bold text-[var(--text-primary)]">Bạn chưa lưu. Bỏ các thay đổi?</p>
              <button type="button" onClick={() => setConfirmDiscard(false)} className={quietButton}>Sửa tiếp</button>
              <button type="button" onClick={discard} className={`${quietButton} !border-rose-400 !text-rose-600 dark:!text-rose-400`}>Bỏ thay đổi</button>
            </>
          ) : step === 1 ? (
            <>
              <button type="button" onClick={close} disabled={uploading || saving || coverBusy} className={quietButton}>Hủy</button>
              <button
                key="next"
                type="button"
                disabled={uploading || saving || coverBusy}
                onClick={() => {
                  const problem = formProblem(form);
                  if (problem) return setError(problem);
                  setError(null);
                  setStep(2);
                }}
                className={primaryButton}
              >
                Tiếp theo <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { setError(null); setStep(1); }} disabled={saving} className={quietButton}>
                <ArrowLeft className="h-4 w-4" /> Quay lại
              </button>
              <button key="save" type="submit" disabled={uploading || saving || coverBusy} className={primaryButton}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu
              </button>
            </>
          )}
        </footer>
      </form>
    </div>,
    document.body,
  );
}
