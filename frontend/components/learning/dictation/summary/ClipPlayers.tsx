"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { clock } from '@/lib/listening/summary';
import { YouTubePlayer, type YouTubePlayerInstance } from '../../listening/YouTubePlayer';
import { focusRing } from '../PracticeParts';

const SPEEDS = [0.75, 1, 1.25];

/** Lets the script below play one of its sentences through the same player. */
export interface ClipHandle {
  playLine: (start: number, end: number) => void;
  pause: () => void;
}

function SpeedButtons({ speed, onChoose }: { speed: number; onChoose: (s: number) => void }) {
  return (
  <div role="group" aria-label="Tốc độ phát" className="flex rounded-full bg-[var(--bg-subtle)] p-1">
    {SPEEDS.map((s) => (
      <button key={s} type="button" aria-pressed={speed === s} onClick={() => onChoose(s)} className={`min-h-8 rounded-full px-2.5 text-xs font-bold tabular-nums cursor-pointer ${focusRing} ${speed === s ? 'bg-[var(--brand-light)] text-[var(--brand-text)] ring-1 ring-[var(--brand)]/40' : 'text-[var(--text-secondary)]'}`}>
        {s}x
      </button>
    ))}
  </div>
  );
}

/** Plays one stretch of a recording and stops at its end. Give it a new `key` for a new stretch. */
export function AudioClipPlayer({ src, start = 0, end, onError, ref, onStopped }: { src: string; start?: number; end?: number; onError?: () => void; ref?: Ref<ClipHandle>; onStopped?: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  // where the sentence being replayed ends; null while the whole stretch is played
  const lineEnd = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const stop = end ?? (duration || Number.POSITIVE_INFINITY);
  const length = Math.max(0, (Number.isFinite(stop) ? stop : 0) - start);

  // timeupdate comes a few times a second, too coarse to stop between two sentences
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const el = audio.current;
      if (!el) return;
      setPosition(Math.max(0, el.currentTime - start));
      if (!el.paused && !el.ended && el.currentTime >= (lineEnd.current ?? stop)) {
        el.pause();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [playing, start, stop]);

  const toggle = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    lineEnd.current = null;
    if (el.currentTime < start || el.currentTime >= stop - 0.1) el.currentTime = start;
    el.playbackRate = speed;
    el.play().catch(() => onError?.());
  }, [onError, speed, start, stop]);

  const seekBy = useCallback(
    (delta: number) => {
      const el = audio.current;
      if (!el) return;
      lineEnd.current = null;
      const maxTime = Number.isFinite(stop) ? stop : el.duration || start;
      const next = Math.min(Math.max(start, el.currentTime + delta), maxTime);
      el.currentTime = next;
      setPosition(Math.max(0, next - start));
    },
    [start, stop],
  );

  useImperativeHandle(
    ref,
    () => ({
      playLine: (from, to) => {
        const el = audio.current;
        if (!el) return;
        lineEnd.current = to;
        el.currentTime = from;
        setPosition(Math.max(0, from - start));
        el.playbackRate = speed;
        el.play().catch(() => onError?.());
      },
      pause: () => audio.current?.pause(),
    }),
    [onError, speed, start],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'A') {
        e.preventDefault();
        toggle();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [seekBy, toggle]);

  return (
    <div className="rounded-2xl bg-[var(--bg-subtle)] p-2.5">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          onStopped?.();
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration)) setDuration(el.duration);
          // a sentence asked for before the file was ready keeps its place
          if (lineEnd.current === null) el.currentTime = start;
        }}
        onError={onError}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Nghe'} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white cursor-pointer ${focusRing}`}>
          {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="h-5 w-5 fill-current" aria-hidden="true" />}
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => seekBy(-5)}
            aria-label="Lùi 5 giây"
            title="Lùi 5 giây (←)"
            className={`inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 hover:border-[var(--brand)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> 5s
          </button>
          <button
            type="button"
            onClick={() => seekBy(5)}
            aria-label="Tiến 5 giây"
            title="Tiến 5 giây (→)"
            className={`inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 hover:border-[var(--brand)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
          >
            5s <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={length || 1}
          step={0.1}
          value={Math.min(position, length || 1)}
          aria-label="Vị trí trong đoạn nghe"
          onChange={(e) => {
            const value = Number(e.target.value);
            lineEnd.current = null;
            setPosition(value);
            if (audio.current) audio.current.currentTime = start + value;
          }}
          className="min-w-24 flex-1 accent-[var(--brand)]"
        />
        <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
          {clock(position)} / {clock(length)}
        </span>
        <SpeedButtons speed={speed} onChoose={(s) => { setSpeed(s); if (audio.current) audio.current.playbackRate = s; }} />
      </div>
    </div>
  );
}

/** The video, with a button that plays one stretch of it. */
export function YouTubeClipPlayer({ videoId, start, end, onError, ref, onStopped }: { videoId: string; start: number; end?: number; onError: () => void; ref?: Ref<ClipHandle>; onStopped?: () => void }) {
  const [player, setPlayer] = useState<YouTubePlayerInstance | null>(null);
  const [speed, setSpeed] = useState(1);
  const watching = useRef(false);
  const lineEnd = useRef<number | null>(null);
  const stopped = useRef(onStopped);
  useEffect(() => {
    stopped.current = onStopped;
  });

  useImperativeHandle(
    ref,
    () => ({
      playLine: (from, to) => {
        if (!player) return;
        lineEnd.current = to;
        player.setPlaybackRate(speed);
        player.seekTo(from, true);
        player.playVideo();
        watching.current = true;
      },
      pause: () => player?.pauseVideo(),
    }),
    [player, speed],
  );

  useEffect(() => {
    watching.current = false;
    if (player?.getPlayerState?.() === 1) player.pauseVideo();
    if (!player || end === undefined) return;
    const timer = setInterval(() => {
      if (watching.current && player.getCurrentTime() >= (lineEnd.current ?? end)) {
        watching.current = false;
        player.pauseVideo();
        stopped.current?.();
      }
    }, 200);
    return () => clearInterval(timer);
  }, [player, start, end]);

  return (
    <div className="space-y-2">
      <div className="mx-auto aspect-video w-full max-w-[calc((100dvh-25rem)*16/9)] min-w-64 overflow-hidden rounded-2xl bg-black">
        <YouTubePlayer videoId={videoId} onReady={setPlayer} onError={onError} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)] p-2">
        <button
          type="button"
          disabled={!player}
          onClick={() => {
            if (!player) return;
            lineEnd.current = null;
            player.setPlaybackRate(speed);
            player.seekTo(start, true);
            player.playVideo();
            watching.current = true;
          }}
          className={`inline-flex min-h-9 items-center gap-2 rounded-full bg-[var(--brand)] px-4 text-sm font-bold text-white cursor-pointer disabled:opacity-50 ${focusRing}`}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Nghe đoạn này
        </button>
        <SpeedButtons speed={speed} onChoose={(s) => { setSpeed(s); player?.setPlaybackRate(s); }} />
      </div>
    </div>
  );
}
