"use client";

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Sparkles } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { COVER_COLORS, COVER_TYPES, MAX_COVER_BYTES, colorOfCover, colorOfTest, coverText, isAutoCover, otherColor } from '@/lib/courses/videos';
import { coverFromLink } from '@/lib/courses/coverLink';
import { errorMessage } from '@/lib/errors';
import { quietButton } from '../dictation/PracticeParts';
import { drawCover } from './drawCover';

const CHOICE_KEY = 'courses:cover-color';
/** A new colour each time, one per test, or a fixed one. */
type Choice = 'random' | 'test' | number;

/** The picture shown in the grid: an uploaded one, a linked one, one drawn from the video's details, or the video's own. */
export function CoverField({
  value,
  youtubeId,
  title,
  testName,
  part,
  kind,
  disabled,
  canUpload,
  onChange,
  onDrawn,
  onUploaded,
  onBusy,
}: {
  value: string;
  youtubeId: string | null;
  title: string;
  testName: string;
  part: number;
  kind?: 'test' | 'theory';
  disabled: boolean;
  /** Whether file storage is set up; a link works without it. */
  canUpload: boolean;
  onChange: (url: string) => void;
  /** Told when the app has just drawn the cover. */
  onDrawn: () => void;
  /** Told about every file sent to storage, so unused ones can be removed. */
  onUploaded: (url: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkNote, setLinkNote] = useState<'checking' | 'used' | 'bad' | null>(null);
  const apply = useRef(onChange);
  useEffect(() => {
    apply.current = onChange;
  });
  // The picture is tried as soon as it is typed or pasted: nothing else to press, and a bad link is never saved.
  useEffect(() => {
    if (!link.trim()) return setLinkNote(null);
    let gone = false;
    setLinkNote('checking');
    const timer = setTimeout(() => {
      const url = coverFromLink(link);
      if (!url) return setLinkNote('bad');
      const picture = new Image();
      picture.onload = () => {
        if (gone) return;
        // Drive answers a file that is not shared with a tiny placeholder
        if (picture.naturalWidth < 100) return setLinkNote('bad');
        apply.current(url);
        setLinkNote('used');
      };
      picture.onerror = () => !gone && setLinkNote('bad');
      picture.src = url;
    }, 400);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [link]);
  const [choice, setChoice] = useState<Choice>('random');
  useEffect(() => {
    const saved = window.localStorage.getItem(CHOICE_KEY);
    if (saved === 'test') setChoice('test');
    else if (saved !== null && COVER_COLORS[Number(saved)]) setChoice(Number(saved));
  }, []);
  const choose = (next: Choice) => {
    setChoice(next);
    try {
      window.localStorage.setItem(CHOICE_KEY, String(next));
    } catch {
      /* not remembered, still applied */
    }
  };
  const preview = value || (youtubeId ? `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg` : '');

  const send = async (make: () => Promise<File>, color?: number) => {
    setError(null);
    setBusy(true);
    onBusy(true);
    try {
      const url = await courseVideosApi.uploadCover(await make(), color);
      onUploaded(url);
      onChange(url);
      setLink('');
      if (color !== undefined) onDrawn();
    } catch (err) {
      setError(errorMessage(err, 'Không tải được ảnh bìa lên.'));
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return setError('Chỉ nhận ảnh JPG, PNG hoặc WebP.');
    if (file.size > MAX_COVER_BYTES) return setError(`Ảnh lớn quá (tối đa ${MAX_COVER_BYTES / 1024 / 1024} MB).`);
    send(async () => file);
  };

  const off = disabled || busy;

  const draw = () => {
    const color = choice === 'random' ? otherColor(colorOfCover(value)) : choice === 'test' ? colorOfTest(testName) : choice;
    send(() => drawCover(coverText({ title, testName, part, kind }), color), color);
  };
  const pill = (on: boolean) => `min-h-8 rounded-full border px-3 text-xs font-bold cursor-pointer ${on ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] text-[var(--text-secondary)]'}`;

  return (
    <div>
      <span className="mb-1.5 block text-sm font-bold text-[var(--text-primary)]">Ảnh bìa (không bắt buộc)</span>
      <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Ảnh bìa hiện tại" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus className="h-8 w-8" aria-hidden="true" />
        )}
        {busy && (
          <span role="status" aria-label="Đang tải ảnh" className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
            <Loader2 className="h-6 w-6 animate-spin" />
          </span>
        )}
      </span>
      <input
        type="url"
        inputMode="url"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        // Enter here must not save the whole form
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        disabled={off}
        aria-label="Link ảnh bìa"
        placeholder="Hoặc dán link ảnh (https://...)"
        className="mt-2 min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
      />
      {linkNote && (
        <p role="status" className={`mt-1 text-xs font-semibold ${linkNote === 'bad' ? 'text-rose-600 dark:text-rose-400' : linkNote === 'used' ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--text-muted)]'}`}>
          {linkNote === 'checking' ? 'Đang kiểm tra link...' : linkNote === 'used' ? 'Đã dùng ảnh từ link này.' : 'Link này không mở ra ảnh. Cần link https tới ảnh; file Drive phải bật chia sẻ cho người có link.'}
        </p>
      )}
      {canUpload && (
      <>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" disabled={off} onClick={() => inputRef.current?.click()} className={`${quietButton} !min-h-10 !px-2`}>
          <ImagePlus className="h-4 w-4" aria-hidden="true" /> Chọn ảnh
        </button>
        <button type="button" disabled={off || !title.trim()} title={title.trim() ? undefined : 'Đặt tên video trước'} onClick={draw} className={`${quietButton} !min-h-10 !px-2`}>
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Tạo tự động
        </button>
      </div>
      <div role="group" aria-label="Màu bìa tự động" className="mt-2 flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={choice === 'random'} onClick={() => choose('random')} title="Mỗi lần bấm một màu khác" className={pill(choice === 'random')}>Ngẫu nhiên</button>
        <button type="button" aria-pressed={choice === 'test'} onClick={() => choose('test')} title="Các video cùng đề có cùng màu" className={pill(choice === 'test')}>Theo đề</button>
        {COVER_COLORS.map((c, i) => (
          <button key={c.name} type="button" aria-label={c.name} aria-pressed={choice === i} title={c.name} onClick={() => choose(i)} style={{ background: `linear-gradient(135deg, ${c.from}, ${c.to})` }} className={`h-6 w-6 rounded-full cursor-pointer ${choice === i ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-card)]' : ''}`} />
        ))}
      </div>
      <input ref={inputRef} type="file" accept={COVER_TYPES.join(',')} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </>
      )}
      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
        {isAutoCover(value) ? 'Bìa tự động: được vẽ lại khi bạn đổi tên, đề hoặc Part rồi lưu.' : 'Ảnh ngang 16:9 đẹp nhất. Không chọn thì dùng ảnh của video.'}
        {value && (
          <>
            {' '}
            <button type="button" disabled={off} onClick={() => { onChange(''); setLink(''); }} className="font-bold text-rose-600 underline cursor-pointer disabled:opacity-50 dark:text-rose-400">Bỏ bìa</button>
          </>
        )}
      </p>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
