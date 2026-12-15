"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COVERS } from '@/lib/listening/library';
import { ArrowLeft, Eye, EyeOff, Loader2, Play } from 'lucide-react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { lineAt } from '@/lib/entertainment/watch';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';
import { SubtitleTab } from './SubtitleTab';
import { LineList } from './LineList';
import { usePractice } from './usePractice';
import { FillTab, QuizTab, SpeakTab, WordsTab } from './StudyTabs';
import { useVideoWords } from './useVideoWords';
import { useTranslations } from './useTranslations';
import { card, focusRing, primary, quiet } from './ui';

const TABS = [['subtitles', 'Phụ đề'], ['speak', 'Phát âm'], ['fill', 'Điền lời'], ['words', 'Từ vựng'], ['quiz', 'Kiểm tra']] as const;
type Tab = (typeof TABS)[number][0];

/** Said under the picture while no line is being said. */
const HINTS: Partial<Record<Tab, string>> = {
  fill: 'Nghe câu rồi gõ từ còn thiếu vào ô trống.',
  words: 'Bấm giờ ở một từ để xem đoạn video có từ đó.',
  quiz: 'Trả lời xong sẽ thấy nghĩa và câu có từ đó trong video.',
};

export interface Player {
  /** Plays one line and stops at its end. */
  playLine: (index: number, rate?: number) => void;
  /** Plays on from this line. */
  seekLine: (index: number) => void;
  pause: () => void;
}

/** The video's picture and a play button, so the frame is never just black before the first play. */
function Poster({ videoId, title, ready, onPlay }: { videoId: string; title: string; ready: boolean; onPlay: () => void }) {
  const [sharp, setSharp] = useState(true);
  return (
    <button type="button" onClick={onPlay} disabled={!ready} aria-label={`Phát video ${title}`} className={`group absolute inset-0 z-[5] flex cursor-pointer items-center justify-center overflow-hidden bg-black disabled:cursor-wait ${focusRing}`}>
      {/* a video without the large picture answers with a tiny grey one, which loads like any other */}
      <img src={(sharp && COVERS[videoId]?.src) || `https://i.ytimg.com/vi/${videoId}/${sharp ? 'maxresdefault' : 'hqdefault'}.jpg`} alt="" onLoad={(e) => { if (sharp && e.currentTarget.naturalWidth <= 120) setSharp(false); }} onError={() => setSharp(false)} className={`absolute inset-0 h-full w-full object-cover ${sharp && COVERS[videoId]?.zoom ? 'scale-[1.35]' : ''}`} />
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white transition-transform group-hover:scale-110 group-disabled:scale-100">
        {ready ? <Play className="ml-1 h-7 w-7 fill-current" aria-hidden /> : <Loader2 className="h-7 w-7 animate-spin" aria-hidden />}
      </span>
    </button>
  );
}

/** The video on one side, the ways to learn from it on the other. */
export function WatchView({ videoId, title, lines, song, onBack }: { videoId: string; title: string; lines: TranscriptSegment[]; song?: boolean; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('subtitles');
  const [current, setCurrent] = useState(-1);
  const [playerError, setPlayerError] = useState(false);
  const yt = useRef<YouTubePlayerInstance | null>(null);
  const [ready, setReady] = useState(false);
  // the poster stands in front of the player until the video has been started once
  const [started, setStarted] = useState(false);
  const stopAt = useRef<number | null>(null);
  // right after a jump the player still reports the old place: the end only counts once it has been before it
  const armed = useRef(false);
  // where the video was when the reading was last left
  const leftAt = useRef(-1);
  // a tab once opened stays, so answers and saved words are still there on coming back
  const [seen, setSeen] = useState<ReadonlySet<Tab>>(() => new Set());
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const words = useVideoWords(videoId, lines, tab === 'words' || tab === 'quiz');
  const translations = useTranslations(videoId, lines);
  // many videos print the words on the picture, which would answer the gaps before they are heard
  const [covered, setCovered] = useState(true);
  const hidden = tab === 'fill' && covered;
  const [practice, setPractice] = usePractice(videoId, lines);
  const speaking = tab === 'speak';

  // the floating tutor button would sit on the panel's own bottom buttons
  useEffect(() => {
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => void delete document.documentElement.dataset.hideFloatingChat;
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const player = yt.current;
      if (!player?.getCurrentTime) return;
      const time = player.getCurrentTime();
      if (stopAt.current !== null) {
        // the line being played stays the current one, also once it has stopped
        if (time < stopAt.current) armed.current = true;
        else if (armed.current) {
          stopAt.current = null;
          player.setPlaybackRate(1);
          player.pauseVideo();
        }
        return;
      }
      if (player.getPlayerState?.() === 1) setCurrent(lineAt(lines, time));
    }, 200);
    return () => clearInterval(timer);
  }, [lines]);

  const start = useCallback((index: number, end: number | null, rate: number) => {
    const line = lines[index];
    const player = yt.current;
    if (!line || !player?.seekTo) return;
    stopAt.current = end;
    armed.current = false;
    setStarted(true);
    setCurrent(index);
    player.setPlaybackRate(rate);
    player.seekTo(line.startTime, true);
    player.playVideo();
  }, [lines]);
  const controls = useMemo<Player>(() => ({
    playLine: (index, rate = 1) => start(index, lines[index]?.endTime ?? null, rate),
    seekLine: (index) => start(index, null, 1),
    pause: () => {
      stopAt.current = null;
      yt.current?.setPlaybackRate?.(1);
      yt.current?.pauseVideo?.();
    },
  }), [start, lines]);

  const open = (next: Tab) => {
    controls.pause();
    // reading carries on where it was, unless the video has moved on since it was left
    if (speaking && next !== 'speak') leftAt.current = current;
    if (next === 'speak' && !speaking && current >= 0 && current !== leftAt.current) setPractice((now) => ({ ...now, index: current }));
    setSeen((all) => new Set(all).add(next));
    setTab(next);
  };
  const onTabKey = (e: React.KeyboardEvent, index: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + TABS.length) % TABS.length;
    open(TABS[next][0]);
    tabRefs.current[next]?.focus();
  };

  const pick = (index: number) => {
    controls.pause();
    setPractice((now) => ({ ...now, index }));
  };

  const panel = (id: Tab) => (tab === id ? 'flex min-h-0 flex-1 flex-col' : 'hidden');

  return (
    <div className="w-full space-y-3 pb-24 lg:pb-0">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Video khác" title="Video khác" className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}><ArrowLeft className="h-4 w-4" aria-hidden /></button>
        <h1 className="min-w-0 truncate text-base font-black text-[var(--text-primary)] sm:text-lg">{title}</h1>
      </div>
      {/* the panel is as tall as what is in it; while reading aloud, the video card with its list of lines follows it */}
      <div className={`grid grid-cols-1 gap-3 lg:grid-cols-12 ${speaking ? 'items-start lg:items-stretch' : 'items-start'}`}>
        <div className={`${card} flex flex-col overflow-hidden !rounded-2xl lg:col-span-7`}>
          <div className="w-full shrink-0 bg-black">
          {/* one size on every tab; on a low window it narrows, to leave room for what is under it */}
          <div className="relative mx-auto aspect-video w-full lg:max-w-[max(24rem,calc((100vh-15.5rem)*16/9))]">
            <YouTubePlayer videoId={videoId} onReady={(p) => { yt.current = p; setReady(!!p); }} onError={() => setPlayerError(true)} />
            {!started && !hidden && !playerError && <Poster videoId={videoId} title={title} ready={ready} onPlay={() => { setStarted(true); yt.current?.playVideo(); }} />}
            {hidden && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-900 px-6 text-center">
                <EyeOff className="h-8 w-8 text-white/60" aria-hidden />
                <p className="text-sm font-semibold text-white/80">Đang che hình để chữ trên video không lộ đáp án.</p>
                <button type="button" onClick={() => setCovered(false)} className={primary}><Eye className="h-4 w-4" aria-hidden /> Hiện hình</button>
              </div>
            )}
          </div>
          </div>
          {speaking && !playerError ? (
            <LineList lines={lines} practice={practice} onPick={pick} className="hidden flex-1 lg:flex lg:min-h-32 lg:[contain:size]" />
          ) : (
          <div className="flex min-h-16 flex-1 flex-col items-center justify-center gap-2 px-4 py-2.5 text-center">
            {playerError ? (
              <p role="alert" className="text-sm font-semibold text-rose-600">YouTube không cho phát video này ở đây. Bạn chọn video khác nhé.</p>
            ) : (
              // the line being said, under the picture, for eyes that are on the video; not while its words are the exercise
              <p lang={tab !== 'fill' && lines[current] ? 'en' : undefined} data-testid="watch-line" className={tab !== 'fill' && lines[current] ? 'text-base font-bold text-[var(--text-primary)] lg:text-xl' : 'text-sm font-semibold text-[var(--text-muted)]'}>{tab !== 'fill' && lines[current] ? lines[current].text : (HINTS[tab] ?? 'Bấm phát để xem câu đang nói')}</p>
            )}
            {tab === 'fill' && !covered && !playerError && (
              <button type="button" onClick={() => setCovered(true)} className={`${quiet} !min-h-8 !text-xs`}><EyeOff className="h-3.5 w-3.5" aria-hidden /> Che hình</button>
            )}
          </div>
          )}
        </div>

        <section aria-label="Học từ video" className={`${card} flex max-h-[80vh] flex-col overflow-hidden !rounded-2xl lg:col-span-5 lg:max-h-[calc(100vh-6.25rem)]`}>
          <div role="tablist" aria-label="Cách học" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[var(--border)] p-2">
            {TABS.map(([id, label], i) => (
              <button key={id} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" id={`watch-tab-${id}`} aria-selected={tab === id} aria-controls="watch-panel" tabIndex={tab === id ? 0 : -1} onClick={() => open(id)} onKeyDown={(e) => onTabKey(e, i)} className={`min-h-10 flex-1 cursor-pointer whitespace-nowrap rounded-xl px-3 text-xs font-extrabold ${focusRing} ${tab === id ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="watch-panel" aria-labelledby={`watch-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
            {tab === 'subtitles' && <SubtitleTab translations={translations} lines={lines} current={current} player={controls} />}
            {tab === 'speak' && <SpeakTab translations={translations} videoId={videoId} title={title} lines={lines} song={song} player={controls} practice={practice} onPractice={setPractice} />}
            {seen.has('fill') && <div className={panel('fill')}><FillTab lines={lines} start={Math.max(0, current)} player={controls} results={practice.fill} onResult={(index, right) => setPractice((now) => ({ ...now, fill: { ...now.fill, [index]: right } }))} /></div>}
            {seen.has('words') && <div className={panel('words')}><WordsTab state={words} lines={lines} player={controls} /></div>}
            {seen.has('quiz') && <div className={panel('quiz')}><QuizTab state={words} lines={lines} player={controls} result={practice.quiz} onFinish={(quiz) => setPractice((now) => ({ ...now, quiz }))} /></div>}
          </div>
        </section>
        {/* on a phone the list comes after the reading itself, or it would push the microphone off the screen */}
        {speaking && !playerError && <LineList lines={lines} practice={practice} onPick={pick} className={`${card} flex h-80 overflow-hidden !rounded-2xl lg:hidden`} />}
      </div>
    </div>
  );
}
