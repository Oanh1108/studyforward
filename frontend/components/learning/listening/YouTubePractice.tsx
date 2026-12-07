"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, RotateCcw } from 'lucide-react';
import { compareWords } from '@/lib/speechAudio';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import type { LessonResults, YouTubePracticeType } from '@/lib/youtubeLessonState';
import { Key, PracticeHeader, ProgressTrack, ResultView, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { SPEEDS, usePlaybackSpeed, usePracticeKeys, useTranslation } from '../dictation/usePracticeControls';
import { YouTubePlayer, type YouTubePlayerInstance } from './YouTubePlayer';
import { ShadowingPanel } from './ShadowingPanel';

const AUTOPLAY_KEY = 'dictation:youtube-autoplay';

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
  queue: number[];
  position: number;
  results: LessonResults;
  answers: Record<number, string>;
  onAnswer: (index: number, text: string) => void;
  onResult: (index: number, score: number) => void;
  onMove: (position: number) => void;
  onFinish: () => void;
  onExit: () => void;
  /** The video's own title, once the player knows it. */
  onVideoTitle: (title: string) => void;
}

export function YouTubePractice({
  videoId, title, type, segments, queue, position, results, answers,
  onAnswer, onResult, onMove, onFinish, onExit, onVideoTitle,
}: YouTubePracticeProps) {
  const index = queue[position];
  const segment = segments[index];
  const input = answers[index] ?? '';
  const checked = type === 'dictation' && results[index] !== undefined;
  const isLast = position === queue.length - 1;

  const [player, setPlayer] = useState<YouTubePlayerInstance | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [speed, setSpeed] = usePlaybackSpeed();
  const [autoPlay, setAutoPlay] = useState(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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

  const clearTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const handleReady = useCallback((ready: YouTubePlayerInstance | null) => setPlayer(ready), []);
  useEffect(() => {
    const name = player?.getVideoData?.().title;
    if (name) onVideoTitle(name);
  }, [player, onVideoTitle]);

  const playSegment = () => {
    if (!player || !segment) return;
    clearTimer();
    player.setPlaybackRate(speed);
    player.seekTo(segment.startTime, true);
    player.playVideo();
    // Right after a jump the player can still report the old time, so only stop once it has been inside the sentence.
    let inside = false;
    timerRef.current = setInterval(() => {
      const now = player.getCurrentTime();
      if (now < segment.endTime) inside = true;
      else if (inside) {
        player.pauseVideo();
        clearTimer();
      }
    }, 100);
  };

  const pause = () => {
    clearTimer();
    player?.pauseVideo();
  };

  // A new sentence: stop the old one, play this one, and put the cursor in the answer box.
  useEffect(() => {
    pause();
    if (player && autoPlay) playSegment();
    if (type === 'dictation') inputRef.current?.focus();
    // only when the sentence changes or the player becomes ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, player]);
  useEffect(() => clearTimer, []);

  const check = (reveal = false) => {
    if (!segment || checked || (!reveal && !input.trim())) return;
    pause();
    const compared = compareWords(segment.text, input);
    onResult(index, compared.extra.length > 0 && compared.score === 100 ? 99 : compared.score);
  };

  const next = () => (isLast ? onFinish() : onMove(position + 1));

  usePracticeKeys({
    enabled: true,
    onEnter: () => {
      if (type !== 'dictation') return;
      if (checked) next();
      else check();
    },
    onReplay: playSegment,
  });

  const { translation, retry } = useTranslation(String(index), segment?.text, checked);
  const answered = Object.keys(results).length;

  if (!segment) return null;

  const rate = (score: number) => {
    onResult(index, score);
    next();
  };

  return (
    <div className="w-full animate-fade-up">
      <PracticeHeader title={title} subtitle={type === 'dictation' ? 'Chép chính tả' : 'Shadowing'} position={position} total={queue.length} onExit={onExit} />
      <ProgressTrack scores={queue.map((i) => results[i])} current={position} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-3 lg:sticky lg:top-24">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
            <YouTubePlayer videoId={videoId} onReady={handleReady} onError={(code) => setPlayerError(PLAYER_ERRORS[code] ?? 'Trình phát YouTube báo lỗi.')} />
            {playerError && (
              <div role="alert" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-900/90 p-4 text-center text-white">
                <AlertTriangle className="h-8 w-8 text-amber-300" aria-hidden="true" />
                <p className="max-w-sm text-sm font-semibold">{playerError}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => onMove(position - 1)} disabled={position === 0} aria-label="Đoạn trước" className={`${quietButton} !min-h-10 !px-3`}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={playSegment} disabled={!player || !!playerError} className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--brand-light)] px-4 text-sm font-bold text-[var(--brand-text)] hover:brightness-95 disabled:opacity-40 ${focusRing}`}>
                <RotateCcw className="h-4 w-4" /> Nghe đoạn này <Key>Ctrl</Key>
              </button>
              <button type="button" onClick={() => onMove(position + 1)} disabled={isLast} aria-label="Đoạn sau" className={`${quietButton} !min-h-10 !px-3`}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div role="group" aria-label="Tốc độ phát" className="flex rounded-full bg-[var(--bg-subtle)] p-1">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={speed === s}
                    onClick={() => {
                      setSpeed(s);
                      player?.setPlaybackRate(s);
                    }}
                    className={`min-h-8 rounded-full px-2.5 text-xs font-bold tabular-nums ${focusRing} ${speed === s ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
              <button type="button" role="switch" aria-checked={autoPlay} onClick={toggleAutoPlay} className={`inline-flex min-h-10 items-center gap-2 rounded-full text-xs font-semibold text-[var(--text-secondary)] ${focusRing}`}>
                Tự phát
                <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${autoPlay ? 'bg-[var(--brand)]' : 'bg-[var(--bg-muted)]'}`} aria-hidden="true">
                  <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${autoPlay ? 'translate-x-4' : ''}`} />
                </span>
              </button>
            </div>
          </div>
        </div>

        <section className="min-w-0 space-y-4 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-sm)] md:p-6">
          {type === 'shadowing' ? (
            <>
              <ShadowingPanel key={index} text={segment.text} onRecordingStart={pause} />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => rate(0)} className={quietButton}>Câu này khó</button>
                <button type="button" onClick={() => rate(100)} className={primaryButton}>{isLast ? 'Đọc ổn, xem kết quả' : 'Đọc ổn, câu tiếp'}</button>
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="yt-answer" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">Gõ lại câu bạn nghe được</label>
                <textarea
                  id="yt-answer"
                  ref={inputRef}
                  value={input}
                  onChange={(e) => onAnswer(index, e.target.value)}
                  readOnly={checked}
                  rows={3}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Gõ những gì bạn nghe được..."
                  className="min-h-28 w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-lg leading-8 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15 read-only:opacity-80"
                />
              </div>
              {checked && <ResultView result={compareWords(segment.text, input)} typed={input} translation={translation} onRetryTranslation={retry} />}
              <div className="flex flex-wrap justify-end gap-2">
                {checked ? (
                  <button type="button" onClick={next} className={primaryButton}>
                    {isLast ? 'Xem kết quả' : 'Câu tiếp theo'} <Key onBrand>Enter</Key>
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={() => check(true)} className={quietButton}>
                      <Eye className="h-4 w-4" /> Xem đáp án
                    </button>
                    <button type="button" onClick={() => check()} disabled={!input.trim()} className={primaryButton}>
                      Kiểm tra <Key onBrand>Enter</Key>
                    </button>
                  </>
                )}
              </div>
            </>
          )}
          {answered > 0 && !isLast && (
            <p className="border-t border-[var(--border)] pt-3 text-center">
              <button type="button" onClick={onFinish} className={`rounded-full px-3 py-1 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-text)] ${focusRing}`}>
                Kết thúc và xem kết quả ({answered} đoạn đã làm)
              </button>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
