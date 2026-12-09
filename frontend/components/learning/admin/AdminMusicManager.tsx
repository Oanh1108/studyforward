"use client";

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Music, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_MUSIC,
  HOLIDAYS_2027,
  lookupYoutubeForAdmin,
  tracksFor,
  updateAdminSiteTheme,
  type MusicTrack,
  type SiteThemeConfig,
} from '@/lib/holidayThemes2027';
import { toast } from '@/lib/toastStore';
import { TetMusicPlayer } from '@/components/learning/tet/TetMusicPlayer';
import { useTetMusicContext } from '@/components/learning/tet/useTetMusic';

const MAX_TRACKS = 30;

function sameList(a: MusicTrack[], b: MusicTrack[]) {
  return a.length === b.length && a.every((t, i) => t.id === b[i].id);
}

/** Admin picks the background music (YouTube) of each holiday. */
export function AdminMusicManager({
  config,
  onChange,
}: {
  config: SiteThemeConfig;
  onChange: (next: SiteThemeConfig) => void;
}) {
  const [holidayId, setHolidayId] = useState<string>(HOLIDAYS_2027[1].id);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState<'add' | 'save' | null>(null);

  const music = useTetMusicContext();
  const holiday = HOLIDAYS_2027.find((h) => h.id === holidayId) ?? HOLIDAYS_2027[0];
  const tracks = tracksFor(holiday.id, config);
  const defaults = DEFAULT_MUSIC[holiday.id] ?? [];
  const isCustom = config.music?.[holiday.id] !== undefined && !sameList(tracks, defaults);

  const save = async (next: MusicTrack[], message: string) => {
    setBusy('save');
    try {
      const saved = await updateAdminSiteTheme({ music: { [holiday.id]: next } });
      onChange(saved);
      toast.success(message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không lưu được danh sách nhạc.');
    } finally {
      setBusy(null);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = link.trim();
    if (!text) return;
    if (tracks.length >= MAX_TRACKS) {
      toast.error(`Mỗi dịp lễ tối đa ${MAX_TRACKS} bài.`);
      return;
    }
    setBusy('add');
    try {
      const info = await lookupYoutubeForAdmin(text);
      if (tracks.some((t) => t.id === info.id)) {
        toast.error('Bài này đã có trong danh sách.');
        return;
      }
      const saved = await updateAdminSiteTheme({
        music: { [holiday.id]: [...tracks, { id: info.id, title: info.title }] },
      });
      onChange(saved);
      setLink('');
      toast.success(`Đã thêm “${info.title}”`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thêm được video này.');
    } finally {
      setBusy(null);
    }
  };

  const move = (index: number, delta: number) => {
    const next = [...tracks];
    const to = index + delta;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to], next[index]];
    void save(next, 'Đã đổi thứ tự bài.');
  };

  return (
    <section className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 md:p-6 shadow-xs">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 py-1 text-xs font-extrabold text-[var(--brand-text)]">
          <Music className="h-3.5 w-3.5" />
          Nhạc nền theo từng dịp lễ
        </div>
        <p className="mt-2 text-xs md:text-sm text-[var(--text-secondary)]">
          Dán link YouTube để thêm bài. Chỉ nhận video còn tồn tại và cho phép nhúng. Nhạc phát qua trình phát YouTube, hệ thống không tải
          nhạc về. Danh sách rỗng nghĩa là dịp đó không phát nhạc. Tắt/bật toàn bộ nhạc ở nút phía trên.
        </p>
      </div>

      {music?.active && music.track ? (
        <TetMusicPlayer
          title={music.track.title}
          playing={music.playing}
          enabled={music.enabled}
          volume={music.volume}
          onVolume={music.setVolume}
          onToggle={music.toggle}
          onNext={music.nextTrack}
        />
      ) : (
        <p className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-muted)]">
          Hiện chưa có nhạc đang phát (không có lễ nào đang bật, lễ đó chưa có bài, hoặc nhạc nền đang tắt ở nút phía trên).
        </p>
      )}

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chọn dịp lễ">
        {HOLIDAYS_2027.map((h) => {
          const n = tracksFor(h.id, config).length;
          const on = h.id === holiday.id;
          return (
            <button
              key={h.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setHolidayId(h.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold cursor-pointer transition-colors ${
                on
                  ? 'bg-[var(--brand)] text-white shadow-sm'
                  : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
              }`}
            >
              <span>{h.emoji}</span>
              {h.shortName}
              <span className={`rounded-full px-1.5 text-[10px] ${on ? 'bg-white/25' : 'bg-[var(--bg-muted)]'}`}>{n}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Dán link YouTube, ví dụ https://www.youtube.com/watch?v=..."
          aria-label="Link YouTube"
          className="h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-base)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy !== null || !link.trim()}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 text-xs sm:text-sm font-bold text-white hover:bg-[var(--brand-hover)] disabled:opacity-50 cursor-pointer"
        >
          {busy === 'add' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Thêm bài
        </button>
      </form>

      {tracks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-sm text-[var(--text-muted)]">
          {holiday.shortName} đang không có nhạc nền.
        </p>
      ) : (
        <ol className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
          {tracks.map((t, i) => {
            const current = music?.activeHoliday?.id === holiday.id && music.track?.id === t.id;
            return (
            <li key={t.id} className={`flex items-center gap-2 px-3 py-2 ${current ? 'bg-[var(--brand-light)] font-bold' : ''}`}>
              <span className="w-5 text-center text-xs font-bold text-[var(--text-muted)]">{i + 1}</span>
              <img
                src={`https://i.ytimg.com/vi/${t.id}/default.jpg`}
                alt=""
                width={64}
                height={36}
                loading="lazy"
                className="h-9 w-16 shrink-0 rounded-md object-cover bg-[var(--bg-muted)]"
              />
              <span className="min-w-0 flex-1 truncate text-sm text-[var(--text-primary)]" title={t.title}>
                {t.title}
              </span>
              <a
                href={`https://www.youtube.com/watch?v=${t.id}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Mở “${t.title}” trên YouTube`}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                disabled={busy !== null || i === 0}
                onClick={() => move(i, -1)}
                aria-label="Đưa lên"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy !== null || i === tracks.length - 1}
                onClick={() => move(i, 1)}
                aria-label="Đưa xuống"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => save(tracks.filter((x) => x.id !== t.id), 'Đã xoá bài khỏi danh sách.')}
                aria-label={`Xoá “${t.title}”`}
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-500/10 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>
          {tracks.length}/{MAX_TRACKS} bài · {isCustom ? 'Danh sách do admin chọn' : 'Danh sách mặc định'}
        </span>
        <button
          type="button"
          disabled={busy !== null || sameList(tracks, defaults)}
          onClick={() => save(defaults, 'Đã khôi phục danh sách mặc định.')}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Khôi phục mặc định
        </button>
      </div>
    </section>
  );
}
