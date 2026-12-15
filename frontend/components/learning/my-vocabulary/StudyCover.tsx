"use client";

/** The column beside the study choices: its own words and figures, or a picture the learner gave the link of. */

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { coverFromLink } from '@/lib/courses/coverLink';
import { userStatsApi } from '@/lib/userStatsApi';

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
const pill = `inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold ${ring}`;
const onPicture = `${pill} bg-black/60 text-white hover:bg-black/75`;

export function StudyCover({ className, children }: { /** How the column looks while there is no picture. */ className: string; children: ReactNode }) {
  // one picture to an account, so every device shows it
  const [picture, setPicture] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState('');
  const [trying, setTrying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    userStatsApi
      .getMyStats()
      .then((stats) => !gone && setPicture(stats.studyCover ? coverFromLink(stats.studyCover) : null))
      .catch(() => {
        /* not reachable: the column keeps its own content */
      });
    return () => {
      gone = true;
    };
  }, []);

  const close = () => {
    setEditing(false);
    setTrying(false);
    setProblem(null);
    setLink('');
  };

  /** Saves the link to the account (empty takes it away); what is on screen changes only once it is saved. */
  const keep = async (url: string | null) => {
    setTrying(true);
    setProblem(null);
    try {
      await userStatsApi.updateProfile({ studyCover: url ?? '' });
      setPicture(url);
      setBroken(false);
      close();
    } catch {
      setTrying(false);
      setProblem('Chưa lưu được. Kiểm tra mạng rồi thử lại.');
    }
  };

  /** The picture is loaded first, so a link that shows nothing is never kept. */
  const save = (event: FormEvent) => {
    event.preventDefault();
    const url = coverFromLink(link);
    if (!url) return setProblem('Hãy dán link ảnh bắt đầu bằng https://');
    setTrying(true);
    setProblem(null);
    const fail = () => {
      setTrying(false);
      setProblem('Link này không mở được ảnh. Hãy dán link trỏ thẳng tới ảnh (.jpg, .png, .webp, .gif).');
    };
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    // Drive answers a file that is not shared with a tiny placeholder
    image.onload = () => (image.naturalWidth < 100 ? fail() : void keep(url));
    image.onerror = fail;
    image.src = url;
  };

  const shown = picture && !broken;
  const form = (
    <form onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && close()} className="relative w-full space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 text-left shadow-md">
      <label className="block text-xs font-bold text-[var(--text-primary)]">
        Link ảnh
        <input
          type="url"
          autoFocus
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://..."
          className="mt-1 h-10 w-full select-text rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
        />
      </label>
      {problem && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{problem}</p>}
      <div className="flex items-center justify-end gap-1.5">
        <button type="button" onClick={close} className={`${pill} text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]`}>Hủy</button>
        <button type="submit" disabled={trying || !link.trim()} className={`${pill} bg-[var(--brand)] text-[var(--text-inverse)] disabled:cursor-not-allowed disabled:opacity-40`}>
          {trying && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
          {trying ? 'Đang thử ảnh…' : 'Dùng ảnh này'}
        </button>
      </div>
    </form>
  );

  if (shown) {
    return (
      <aside aria-label="Ảnh góc học" className="relative order-2 flex min-h-64 flex-col justify-end overflow-hidden rounded-3xl bg-[var(--bg-muted)] p-3 lg:order-1">
        {/* out of the flow: the column takes the height of the choices, not of the picture */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
        {editing ? (
          form
        ) : (
          <div className="relative flex flex-wrap justify-center gap-1.5">
            {problem && <p role="alert" className="w-full rounded-lg bg-black/70 px-2 py-1 text-center text-xs font-semibold text-white">{problem}</p>}
            <button type="button" onClick={() => setEditing(true)} className={onPicture}>
              <ImagePlus aria-hidden="true" className="h-3.5 w-3.5" /> Đổi ảnh
            </button>
            <button type="button" disabled={trying} onClick={() => void keep(null)} className={onPicture}>
              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Bỏ ảnh
            </button>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside aria-label="Tiến độ của bạn" className={className}>
      {children}
      {broken && !editing && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">Ảnh bạn chọn không tải được nữa.</p>}
      {editing ? (
        form
      ) : (
        <button type="button" onClick={() => setEditing(true)} className={`${pill} text-[var(--brand-text)] hover:bg-[var(--bg-card)]`}>
          <ImagePlus aria-hidden="true" className="h-3.5 w-3.5" /> Dùng ảnh của bạn
        </button>
      )}
    </aside>
  );
}
