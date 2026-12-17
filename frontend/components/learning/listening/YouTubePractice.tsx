"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ChevronLeft, ChevronRight, Eye, EyeOff, Lightbulb, Play, RotateCcw, Settings, X } from 'lucide-react';
import { compareWords } from '@/lib/speechAudio';
import { CheckedTextarea } from '../dictation/CheckedTextarea';
import { useTypingHint } from '../dictation/useTypingHint';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import type { LessonResults, YouTubePracticeType } from '@/lib/youtubeLessonState';
import { Key, ResultView, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { SPEEDS, usePlaybackSpeed, usePracticeKeys, useTranslation } from '../dictation/usePracticeControls';
import { YouTubePlayer, type YouTubePlayerInstance } from './YouTubePlayer';
import { ShadowingPanel } from './ShadowingPanel';
import { useStudyClock } from '../useStudyClock';
import { WeakSentences } from './WeakSentences';
import { ConfirmDialog } from '../community/groups/ConfirmDialog';
import { noteSeconds } from '@/lib/dictation/noteJump';
import { type Split } from '@/lib/listening/split';

const AUTOPLAY_KEY = 'dictation:youtube-autoplay';
const COVER_KEY = 'dictation:youtube-cover';
/** How much of the video's height is covered, in percent; 0 means off. */
const COVER_DEFAULT = 24;

/** An on/off setting: its name on the left, the switch on the right. */
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onChange} className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-lg text-sm font-semibold text-[var(--text-primary)] ${focusRing}`}>
      {label}
      <span className={`flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors ${on ? 'border-transparent bg-[var(--brand)]' : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'}`} aria-hidden="true">
        <span className={`h-3.5 w-3.5 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-transform ${on ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

const PLAYER_ERRORS: Record<number, string> = {
  0: 'Không tải được trình phát YouTube. Kiểm tra mạng hoặc tiện ích chặn quảng cáo.',
  2: 'Mã video không hợp lệ.',
  100: 'Không tìm thấy video (có thể đã bị xóa hoặc để riêng tư).',
  101: 'Chủ video không cho phép phát video này ở trang khác.',
  150: 'Chủ video không cho phép phát video này ở trang khác.',
};

interface YouTubePracticeProps {
  videoId: string;
  title: string;
  type: YouTubePracticeType;
  segments: TranscriptSegment[];
  split: Split;
  queue: number[];
  position: number;
  results: LessonResults;
  answers: Record<number, string>;
  onAnswer: (index: number, text: string) => void;
  onResult: (index: number, score: number) => void;
  /** Clears one sentence so it can be done again. */
  onRetry: (index: number) => void;
  /** Types one sentence again, wherever it is in the lesson. */
  onRetype: (index: number) => void;
  /** Types these sentences again, one after another. */
  onRetypeAll: (indexes: number[]) => void;
  /** Back from a round of some sentences to the whole lesson. */
  onWholeLesson: () => void;
  onMove: (position: number) => void;
  onFinish: () => void;
  onExit: () => void;
  /** The video's own title, once the player knows it. */
  onVideoTitle: (title: string) => void;
}

export function YouTubePractice({
  videoId, title, type, segments, split, queue, position, results, answers,
  onAnswer, onResult, onRetry, onRetype, onRetypeAll, onWholeLesson, onMove, onFinish, onExit, onVideoTitle,
}: YouTubePracticeProps) {
  useStudyClock(true);
  useEffect(() => {
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => {
      delete document.documentElement.dataset.hideFloatingChat;
    };
  }, []);
  const index = queue[position];
  const segment = segments[index];
  const input = answers[index] ?? '';
  const checked = type === 'dictation' && results[index] !== undefined;
  const isLast = position === queue.length - 1;
  const hint = useTypingHint(index, segment?.text ?? '', input);

  const [player, setPlayer] = useState<YouTubePlayerInstance | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [speed, setSpeed] = usePlaybackSpeed();
  const [autoPlay, setAutoPlay] = useState(true);
  // Until the video has played, its cover picture is shown: a player told to pause before starting is just black.
  const [started, setStarted] = useState(false);
  const [cover, setCover] = useState(COVER_DEFAULT);
  const [coverSize, setCoverSize] = useState(COVER_DEFAULT);
  // Where playback is relative to the stop at the end of the sentence.
  const watch = useRef({ inside: false, stopped: false, sawPause: false });
  const justPlayedIndex = useRef<number | null>(null);
  const playKickRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // while the learner records, the video stays silent
  const recording = useRef(false);
  // Things set once in a while live in a panel, so the bar keeps only what is pressed all the time.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!settingsOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !settingsRef.current?.contains(e.target as Node)) setSettingsOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [settingsOpen]);

  useEffect(() => setAutoPlay(window.localStorage.getItem(AUTOPLAY_KEY) !== 'off'), []);
  const toggleAutoPlay = () => {
    const value = !autoPlay;
    setAutoPlay(value);
    try {
      window.localStorage.setItem(AUTOPLAY_KEY, value ? 'on' : 'off');
    } catch {
      /* not remembered, still applied */
    }
  };

  useEffect(() => {
    const saved = window.localStorage.getItem(COVER_KEY);
    if (saved === null) return;
    const value = Number(saved);
    if (value === 0 || (value >= 12 && value <= 60)) setCover(value);
    if (value >= 12 && value <= 60) setCoverSize(value);
  }, []);
  const chooseCover = (value: number) => {
    setCover(value);
    if (value) setCoverSize(value);
    try {
      window.localStorage.setItem(COVER_KEY, String(value));
    } catch {
      /* not remembered, still applied */
    }
  };

  const handleReady = useCallback((ready: YouTubePlayerInstance | null) => setPlayer(ready), []);
  useEffect(() => {
    const name = player?.getVideoData?.().title;
    if (name) onVideoTitle(name);
  }, [player, onVideoTitle]);

  /** After a button press the learner goes on typing, and Enter must not press that button again. */
  const backToAnswer = () => {
    if (type === 'dictation' && !checked) inputRef.current?.focus();
  };

  const kickPlay = (targetPlayer: YouTubePlayerInstance, startTime: number) => {
    if (playKickRef.current) clearTimeout(playKickRef.current);
    targetPlayer.setPlaybackRate(speed);
    targetPlayer.seekTo(startTime, true);
    targetPlayer.playVideo();
    // YouTube IFrame API can drop playVideo() if called in the same tick as seekTo() from a paused state
    playKickRef.current = setTimeout(() => {
      if (!recording.current && targetPlayer.getPlayerState?.() !== 1) {
        targetPlayer.playVideo();
      }
    }, 180);
  };

  const playSegment = () => {
    backToAnswer();
    if (!player || !segment || recording.current) return;
    watch.current = { inside: false, stopped: false, sawPause: false };
    kickPlay(player, segment.startTime);
  };

  const pause = () => {
    if (playKickRef.current) {
      clearTimeout(playKickRef.current);
      playKickRef.current = null;
    }
    watch.current.inside = false;
    if (started) player?.pauseVideo();
  };

  // Playback stops at the end of the sentence however it was started, including with the video's own button.
  const from = segment?.startTime ?? 0;
  const to = segment ? Math.max(segment.startTime + 0.5, segment.endTime) : 0;
  // Only a different sentence starts the watch afresh: moving the stop while it plays must still stop it.
  useEffect(() => {
    watch.current = { inside: false, stopped: false, sawPause: false };
  }, [player, from]);
  useEffect(() => {
    if (!player || to <= from) return;
    const timer = setInterval(() => {
      const w = watch.current;
      const now = player.getCurrentTime();
      const playing = player.getPlayerState?.() === 1;
      if (playing) setStarted(true);
      if (playing && recording.current) {
        player.pauseVideo(); // started with the video's own button
        return;
      }
      if (w.stopped) {
        if (!playing) w.sawPause = true;
        // pressing play where it stopped means "again", not "carry on into the next sentence"
        else if (w.sawPause && now >= to - 0.2 && now < to + 1.5) {
          watch.current = { inside: false, stopped: false, sawPause: false };
          player.seekTo(from, true);
          return;
        }
      }
      // right after a jump the player can still report the old time, so only stop once it has been inside
      if (now >= from - 0.5 && now < to - 0.05) {
        w.inside = true;
        w.stopped = false;
      } else if (w.inside && now >= to - 0.05) {
        player.pauseVideo();
        watch.current = { inside: false, stopped: true, sawPause: false };
      }
    }, 100);
    return () => clearInterval(timer);
  }, [player, from, to]);

  // A new sentence: play this one when autoPlay is on (avoiding double-seek if next() already started it synchronously), and put the cursor in the answer box.
  useEffect(() => {
    if (justPlayedIndex.current === index) {
      justPlayedIndex.current = null;
    } else if (player && autoPlay) {
      playSegment();
    } else {
      if (player && segment) {
        if (playKickRef.current) {
          clearTimeout(playKickRef.current);
          playKickRef.current = null;
        }
        watch.current = { inside: false, stopped: false, sawPause: false };
        player.seekTo(segment.startTime, true);
        player.pauseVideo();
      } else {
        pause();
      }
    }
    if (type === 'dictation') inputRef.current?.focus();
    // only when the sentence changes or the player becomes ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, split, player]);

  const check = (reveal = false) => {
    if (!segment || checked || (!reveal && !input.trim())) return;
    pause();
    onAnswer(index, input); // also when nothing was typed, so the result can be shown again
    const compared = compareWords(segment.text, input);
    onResult(index, compared.extra.length > 0 && compared.score === 100 ? 99 : compared.score);
  };

  const next = () => {
    if (isLast) {
      onFinish();
      return;
    }
    const nextPos = position + 1;
    const nextIdx = queue[nextPos];
    const nextSeg = segments[nextIdx];
    if (autoPlay && player && !playerError && nextSeg && !recording.current) {
      setStarted(true);
      justPlayedIndex.current = nextIdx;
      watch.current = { inside: false, stopped: false, sawPause: false };
      kickPlay(player, nextSeg.startTime);
    }
    onMove(nextPos);
  };

  usePracticeKeys({
    enabled: true,
    onEnter: () => {
      if (type !== 'dictation') return;
      if (checked) next();
      else check();
    },
    onReplay: playSegment,
    onPrev: () => {
      if (position > 0) onMove(position - 1);
    },
    onNext: () => {
      if (!isLast) onMove(position + 1);
    },
  });

  const { translation, retry } = useTranslation(String(index), segment?.text, checked || type === 'shadowing');
  const answered = Object.keys(results).length;
  // progress is what has been done, not how far down the list the learner has jumped
  const done = queue.filter((i) => results[i] !== undefined).length;
  const percent = queue.length ? Math.round((done / queue.length) * 100) : 0;

  if (!segment) return null;

  const seconds = noteSeconds(segments);

  return (
    <div className="w-full animate-fade-up space-y-3">
      <header className="flex items-center gap-3 max-md:flex-wrap max-md:gap-y-1">
        <button type="button" onClick={onExit} aria-label="Thoát" title="Thoát" className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 truncate max-md:basis-[calc(100%-3.25rem)] text-base font-extrabold tracking-tight text-[var(--text-primary)] md:text-lg">
          {title}
        </h1>
        <div className="ml-auto flex items-center gap-2.5 max-md:hidden">
          <div role="progressbar" aria-label={`Đã làm ${done} trên ${queue.length} câu`} title={`Đã làm ${done}/${queue.length} câu`} aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={done} className="h-2.5 w-44 shrink-0 overflow-hidden rounded-full bg-slate-300/80 ring-1 ring-[var(--border)] dark:bg-slate-700/80">
            <div className="h-full rounded-full bg-[var(--brand)] transition-all duration-300" style={{ width: `${percent}%` }} />
          </div>
          <span className="rounded-full border border-[var(--border)] bg-[var(--bg-card)]/90 px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[var(--brand-text)] shadow-xs">
            {percent}%
          </span>
        </div>
        <p className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]/90 px-2.5 py-1 text-sm font-extrabold tabular-nums text-[var(--text-primary)] shadow-xs max-md:ml-auto" aria-label={`Câu ${position + 1} trên ${queue.length}`}>
          {position + 1} / {queue.length}
        </p>
        {queue.length < segments.length && (
          <button type="button" onClick={onWholeLesson} className={`${quietButton} !min-h-9 shrink-0 !px-3`}>
            Về cả bài
          </button>
        )}
        {type === 'dictation' && <WeakSentences segments={segments} results={results} onOne={onRetype} onAll={onRetypeAll} />}
        {answered > 0 && !(isLast && checked) && (
          <button
            type="button"
            onClick={() => (answered < queue.length ? setConfirmFinish(true) : onFinish())}
            aria-label={`Kết thúc và xem kết quả (${answered} câu đã làm)`}
            title={`${answered} câu đã làm`}
            className={`shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold text-zinc-600 transition-colors hover:bg-rose-50 hover:text-rose-600 ${focusRing}`}
          >
            Kết thúc
          </button>
        )}
      </header>

      {/* the video is as wide as one screen's height allows; the answer card takes the rest and is just as tall */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,min(62%,calc((100dvh-17.5rem)*16/9)))_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
            <div className="absolute inset-0">
              <YouTubePlayer videoId={videoId} onReady={handleReady} onError={(code) => setPlayerError(PLAYER_ERRORS[code] ?? 'Trình phát YouTube báo lỗi.')} />
            </div>
            {!started && !playerError && (
              <button
                type="button"
                onClick={() => {
                  setStarted(true);
                  playSegment();
                }}
                disabled={!player}
                aria-label="Phát video"
                className={`group absolute inset-0 z-[5] flex items-center justify-center ${focusRing}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth <= 120 && !img.src.endsWith('/hqdefault.jpg')) {
                      img.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                    }
                  }}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.src.endsWith('/hqdefault.jpg')) {
                      img.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                    }
                  }}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white transition-transform group-hover:scale-110 group-disabled:opacity-60">
                  <Play className="h-7 w-7 fill-current" aria-hidden="true" />
                </span>
              </button>
            )}
            {/* kept after checking too: the frame the video stopped on often already shows the next sentence */}
            {type === 'dictation' && started && cover > 0 && (
              <div
                data-testid="subtitle-cover"
                className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center bg-slate-950 px-4 text-xs font-semibold text-slate-300"
                style={{ height: `${cover}%` }}
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-gradient-to-t from-slate-950 to-transparent" />
                <button
                  type="button"
                  onClick={() => chooseCover(0)}
                  className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white ${focusRing}`}
                  title="Bấm để mở phụ đề trên video"
                >
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Phụ đề đang được che</span>
                </button>
              </div>
            )}
            {playerError && (
              <div role="alert" className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-900/90 p-4 text-center text-white">
                <AlertTriangle className="h-8 w-8 text-amber-300" aria-hidden="true" />
                <p className="max-w-sm text-sm font-semibold">{playerError}</p>
              </div>
            )}
          </div>

          <div ref={settingsRef} className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5 shadow-[var(--shadow-sm)]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onMove(position - 1)}
                disabled={position === 0}
                aria-label="Câu trước"
                title="Câu trước (phím ←)"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-transparent text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={playSegment}
                aria-label="Nghe câu này"
                title="Nghe câu này (phím Ctrl)"
                disabled={!player || !!playerError}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--text-inverse)] shadow-xs transition-all hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onMove(position + 1)}
                disabled={isLast}
                aria-label="Câu sau"
                title="Câu sau (phím →)"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-transparent text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <p className="hidden text-xs text-slate-400 xl:block">
              {type === 'dictation' && !checked ? 'Enter: Kiểm tra • Tab: Nghe lại' : 'Enter: Câu tiếp theo • Tab: Nghe lại'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Tốc độ phát nhanh"
                className="hidden items-center gap-0.5 rounded-xl bg-[var(--bg-subtle)]/70 p-0.5 sm:inline-flex"
              >
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={speed === s}
                    onClick={() => {
                      setSpeed(s);
                      player?.setPlaybackRate(s);
                      backToAnswer();
                    }}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${focusRing} ${
                      speed === s
                        ? 'bg-white text-rose-600 shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={settingsOpen}
                aria-label="Tùy chỉnh"
                title="Tùy chỉnh"
                onClick={() => setSettingsOpen((v) => !v)}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${focusRing} ${
                  settingsOpen
                    ? 'bg-[var(--brand-light)] text-[var(--brand-text)]'
                    : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {settingsOpen && (
              <div
                role="dialog"
                aria-label="Tùy chỉnh"
                className="absolute bottom-full right-0 z-30 mb-2.5 w-[22.5rem] max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-[0_20px_48px_-12px_rgba(15,23,42,0.22)] ring-1 ring-black/5 animate-fade-up"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-light)] text-[var(--brand-text)]">
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>Tùy chỉnh phát</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    aria-label="Đóng tùy chỉnh"
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2">
                  {type === 'dictation' && (
                    <div className="rounded-xl border border-[var(--border)]/80 bg-[var(--bg-subtle)]/55 px-3 py-1.5">
                      <Toggle label="Che phụ đề" on={cover > 0} onChange={() => chooseCover(cover > 0 ? 0 : coverSize)} />
                      {cover > 0 && (
                        <label className="mt-1.5 flex items-center gap-2.5 border-t border-[var(--border)]/70 pb-1 pt-2 text-xs font-medium text-[var(--text-secondary)]">
                          <span className="shrink-0">Độ cao che</span>
                          <input
                            type="range"
                            min={12}
                            max={60}
                            step={2}
                            value={cover}
                            onChange={(e) => chooseCover(Number(e.target.value))}
                            className="min-w-0 flex-1 accent-[var(--brand)]"
                          />
                          <span className="w-8 text-right font-bold tabular-nums text-[var(--text-primary)]">{cover}%</span>
                        </label>
                      )}
                    </div>
                  )}
                  <div className="rounded-xl border border-[var(--border)]/80 bg-[var(--bg-subtle)]/55 px-3 py-1.5">
                    <Toggle label="Tự phát khi chuyển câu" on={autoPlay} onChange={toggleAutoPlay} />
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:relative">
          <section aria-label="Bài làm" className="flex flex-col gap-3 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-sm)] lg:absolute lg:inset-0">
            {type === 'shadowing' ? (
              <ShadowingPanel
                key={index}
                text={segment.text}
                note={{ type: 'video', id: videoId, name: title, at: noteSeconds(segments)[index] }}
                translation={translation}
                earlier={results[index]}
                isLast={isLast}
                modelSeconds={(to - from) / speed}
                onPlayModel={playSegment}
                onStopModel={pause}
                onRecordingChange={(on) => {
                  recording.current = on;
                }}
                onMark={(passed) => onResult(index, passed ? 100 : 0)}
                onNext={next}
              />
            ) : (
              <>
                {checked && answers[index] === undefined ? (
                  // done on another day: the score is kept, what was typed is not, so the answer is not given away
                  <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
                    <p className="text-4xl font-extrabold tabular-nums text-[var(--text-primary)]">{results[index]}%</p>
                    <p className="text-sm font-semibold text-[var(--text-secondary)]">Bạn đã làm câu này ở lần học trước.</p>
                  </div>
                ) : checked ? (
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <ResultView key={index} plain echo note={{ type: 'video', id: videoId, name: title, at: seconds[index] }} result={compareWords(segment.text, input)} typed={input} translation={translation} onRetryTranslation={retry} />
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col">
                    <label htmlFor="yt-answer" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">Gõ lại câu bạn nghe được</label>
                    <CheckedTextarea
                      id="yt-answer"
                      inputRef={inputRef}
                      value={input}
                      onChange={(value) => onAnswer(index, value)}
                      target={segment.text}
                      placeholder="Gõ những gì bạn nghe được..."
                    />
                    {hint.line}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-3">
                  {checked ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onRetry(index);
                          // the box is back after the next render
                          setTimeout(() => {
                            inputRef.current?.focus();
                            playSegment();
                          });
                        }}
                        className={`${quietButton} !border-0 bg-transparent`}
                      >
                        <RotateCcw className="h-4 w-4" /> Gõ lại câu này
                      </button>
                      <button type="button" onClick={next} className={primaryButton}>
                        {isLast ? 'Xem kết quả' : 'Câu tiếp theo'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => { hint.ask(); inputRef.current?.focus(); }} disabled={hint.done} className={`${quietButton} !border-0 bg-transparent`}>
                        <Lightbulb className="h-4 w-4" /> {hint.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => check(true)}
                        aria-label="Hiện/ẩn đáp án"
                        title="Hiện/ẩn đáp án"
                        className={`${quietButton} !border-0 bg-transparent !px-3.5`}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Đáp án</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => check()}
                        disabled={!input.trim()}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-sm font-bold transition-colors ${focusRing} ${
                          input.trim()
                            ? 'cursor-pointer bg-rose-600 text-white shadow-[0_8px_20px_-8px_var(--brand)] hover:bg-rose-700'
                            : 'cursor-not-allowed bg-slate-100 text-slate-400'
                        }`}
                      >
                        Kiểm tra
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
      {confirmFinish && (
        <ConfirmDialog
          title="Kết thúc bài luyện?"
          message={`Bạn đã làm ${answered}/${queue.length} câu. Xem tổng kết ngay bây giờ?`}
          confirmLabel="Xem kết quả"
          action={async () => {
            setConfirmFinish(false);
            onFinish();
          }}
          onClose={() => setConfirmFinish(false)}
        />
      )}
    </div>
  );
}
