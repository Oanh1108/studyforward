"use client";

/** The learner's own picture behind the folder page's banner, given as a link and kept on the account. */

import { useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { coverFromLink } from '@/lib/courses/coverLink';
import { userStatsApi } from '@/lib/userStatsApi';
import { useT } from '@/lib/i18n/useT';

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C2332]';
const pill = `inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${ring}`;
const quiet = `${pill} border border-slate-200/70 bg-white/75 backdrop-blur-xs text-slate-600 hover:bg-white hover:text-slate-900 dark:border-[#2A3F5D] dark:bg-[#162338]/80 dark:text-[#E2E8F0] dark:hover:bg-[#162338]`;

export function useVocabBanner() {
  const [picture, setPicture] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let gone = false;
    userStatsApi
      .getMyStats()
      .then((stats) => !gone && setPicture(stats.vocabBanner ? coverFromLink(stats.vocabBanner) : null))
      .catch(() => {
        /* not reachable: the banner keeps its own look */
      });
    return () => {
      gone = true;
    };
  }, []);

  /** Saves the link to the account (null takes it away); the screen changes only once it is saved. */
  const keep = async (url: string | null) => {
    await userStatsApi.updateProfile({ vocabBanner: url ?? '' });
    setPicture(url);
    setBroken(false);
  };

  return { picture, broken, shown: picture !== null && !broken, fail: () => setBroken(true), keep };
}

type Banner = ReturnType<typeof useVocabBanner>;

/** The picture, darkened on the side the words are on. */
export function VocabBannerPicture({ banner }: { banner: Banner }) {
  if (!banner.shown || !banner.picture) return null;
  return (
    <>
      {/* out of the flow: the banner keeps its height whatever the picture's shape */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.picture} alt="" data-testid="vocab-banner" referrerPolicy="no-referrer" onError={banner.fail} className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 bg-black/55 md:bg-transparent md:bg-gradient-to-r md:from-black/70 md:via-black/40 md:to-black/5" />
    </>
  );
}

export function VocabBannerControls({ banner }: { banner: Banner }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState('');
  const [trying, setTrying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => {
    setEditing(false);
    setTrying(false);
    setProblem(null);
    setLink('');
  };

  const keep = async (url: string | null) => {
    setTrying(true);
    setProblem(null);
    try {
      await banner.keep(url);
      close();
    } catch {
      setTrying(false);
      setProblem(t('Chưa lưu được. Kiểm tra mạng rồi thử lại.'));
    }
  };

  /** The picture is loaded first, so a link that shows nothing is never kept. */
  const save = (event: FormEvent) => {
    event.preventDefault();
    const url = coverFromLink(link);
    if (!url) return setProblem(t('Hãy dán link ảnh bắt đầu bằng https://'));
    setTrying(true);
    setProblem(null);
    const fail = () => {
      setTrying(false);
      setProblem(t('Link này không mở được ảnh. Hãy dán link trỏ thẳng tới ảnh (.jpg, .png, .webp, .gif).'));
    };
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    // Drive answers a file that is not shared with a tiny placeholder
    image.onload = () => (image.naturalWidth < 100 ? fail() : void keep(url));
    image.onerror = fail;
    image.src = url;
  };

  if (editing) {
    return (
      <form aria-label={t('Đổi ảnh banner')} onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && close()} className="absolute bottom-3 right-3 z-20 w-[min(24rem,calc(100%-1.5rem))] space-y-2 rounded-2xl border border-[#D5E3F3] bg-[#FFFFFF] p-3 shadow-lg dark:border-[#2A3F5D] dark:bg-[#162338]">
        <label className="block text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {t('Link ảnh banner')}
          <input
            type="url"
            autoFocus
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://..."
            className="mt-1 h-10 w-full rounded-xl border border-[#CFE3FA] bg-[#FFFFFF] px-3 text-sm font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-[#263954] dark:bg-[#132034] dark:text-[#F1F5F9]"
          />
        </label>
        {problem ? (
          <p role="alert" className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">{problem}</p>
        ) : (
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{t('Ảnh nằm ngang, rộng từ 1600px là đẹp nhất.')}</p>
        )}
        <div className="flex items-center justify-end gap-1.5">
          <button type="button" onClick={close} className={quiet}>{t('Hủy')}</button>
          <button type="submit" disabled={trying || !link.trim()} className={`${pill} bg-[#8C2332] text-white hover:bg-[#761C29] disabled:cursor-not-allowed disabled:opacity-40`}>
            {trying && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
            {trying ? t('Đang thử ảnh…') : t('Dùng ảnh này')}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="absolute bottom-3 right-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center justify-end gap-1.5">
      {(banner.broken || problem) && (
        <p role="alert" className="rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-semibold text-[#B91C1C]">{problem ?? t('Ảnh bạn chọn không tải được nữa.')}</p>
      )}
      <button type="button" onClick={() => setEditing(true)} title={t('Đổi ảnh minh họa banner')} className={quiet}>
        <ImagePlus aria-hidden="true" className="h-3.5 w-3.5" /> {t('Đổi ảnh')}
      </button>
      {banner.picture && (
        <button type="button" disabled={trying} onClick={() => void keep(null)} className={quiet}>
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> {t('Bỏ ảnh')}
        </button>
      )}
    </div>
  );
}
