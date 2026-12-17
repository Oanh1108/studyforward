"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, Eye, Lightbulb, Headphones, Mic, Pause, Play, Repeat, Settings, Volume2, VolumeX } from 'lucide-react';
import { compareWords, type WordComparison } from '@/lib/speechAudio';

import type { PracticeSegment, PracticeSpec, SegmentOutcome } from './types';
import { PracticeSummary } from './PracticeSummary';
import { ShadowingPanel } from './ShadowingPanel';
import { NotedWords } from '../notes/NoteAudio';
import { useSegmentPlayer } from './useSegmentPlayer';
import { useStudyClock } from '../useStudyClock';
import { CheckedTextarea } from './CheckedTextarea';
import { useTypingHint } from './useTypingHint';
import { PracticeHeader, ProgressTrack, ResultView, actionsCell, focusRing, primaryButton, quietButton } from './PracticeParts';
import { SPEEDS, usePlaybackSpeed, usePracticeKeys, useTranslation } from './usePracticeControls';
import { clearResume, groupsCompletedBy, loadResume, saveResume } from '@/lib/dictation/session';
import { currentOwner } from '@/lib/dictation/owner';
import { practiceStorageKey, restorePracticeProgress } from '@/lib/dictation/persisted';
import { clearSession, readSession, writeSession } from '@/lib/sessionState';

interface PracticeSessionProps {
  spec: PracticeSpec;
  onExit: () => void;
  /** Called as soon as every sentence of an item has been checked. */
  onItemsDone?: (items: { id: string; score: number }[]) => void;
}

const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const tagLabel = (tag?: string) => (tag === 'Q' ? 'Câu hỏi' : tag ? `Lựa chọn ${tag}` : null);
const speakerLabel = (speaker?: string) => {
  if (!speaker) return null;
  const n = speaker.slice(1);
  return `${speaker[0] === 'M' ? 'Nam' : 'Nữ'}${n ? ` ${n}` : ''}`;
};

export function PracticeSession({ spec, onExit, onItemsDone }: PracticeSessionProps) {
  const [queue, setQueue] = useState<PracticeSegment[]>(spec.segments);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<WordComparison | null>(null);
  const [outcomes, setOutcomes] = useState<SegmentOutcome[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [speed, setSpeed] = usePlaybackSpeed();
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { play, stop, seek, setRate, isPlaying, notice, progress, duration, volume, setVolume } = useSegmentPlayer();
  const [speedOpen, setSpeedOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [practiceMode, setPracticeMode] = useState<'dictation' | 'shadowing'>(spec.initialMode ?? 'dictation');
  const [loopShadow, setLoopShadow] = useState(false);
  const manualStopRef = useRef(false);
  const micOnRef = useRef(false);
  const [micOn, setMicOn] = useState(false);
  const changeMic = useCallback((on: boolean) => {
    micOnRef.current = on;
    setMicOn(on);
  }, []);
  const wasPlayingRef = useRef(false);
  // After a reload, carry on at the same sentence: the position is kept per browser tab
  const storageKey = practiceStorageKey(spec);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = restorePracticeProgress(spec, readSession(storageKey));
    if (saved) {
      setQueue(saved.queue);
      setIndex(saved.index);
      setInput(saved.input);
      setOutcomes(saved.outcomes);
      setAnswers(saved.answers ?? {});
      setFinished(saved.finished);
      // the sentence on screen was already checked: show its result again
      const current = saved.queue[saved.index];
      if (current && saved.outcomes.some((o) => o.segmentId === current.id)) setResult(compareWords(current.text, saved.input));
    }
    setReady(true);
    // only when this session starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready) return;
    const state = { queueIds: queue.map((s) => s.id), index, input, outcomes, finished, answers };
    writeSession(storageKey, state);
    // Also kept beyond this tab, so leaving half way does not throw the work away.
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    if (!finished) {
      if (outcomes.length > 0) saveResume(window.localStorage, { owner, spec, state });
    } else {
      const saved = loadResume(window.localStorage, owner);
      if (saved && practiceStorageKey(saved.spec) === storageKey) clearResume(window.localStorage);
    }
  }, [ready, spec, storageKey, queue, index, input, outcomes, finished, answers]);
  useStudyClock(!finished);
  useEffect(() => {
    if (finished) return;
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => {
      delete document.documentElement.dataset.hideFloatingChat;
    };
  }, [finished]);

  const segment = queue[index];
  const hint = useTypingHint(segment?.id ?? index, segment?.text ?? '', input);
  const playSegment = useCallback(
    () => {
      if (micOnRef.current) return;
      manualStopRef.current = false;
      if (segment) play({ text: segment.text, clip: segment.clip, audioSrc: spec.audioSrc, rate: speed });
    },
    [play, segment, spec.audioSrc, speed],
  );
  const stopAudio = useCallback(() => {
    manualStopRef.current = true;
    stop();
  }, [stop]);

  // Auto-loop current sentence when Repeat is enabled
  useEffect(() => {
    const prev = wasPlayingRef.current;
    wasPlayingRef.current = isPlaying;
    if (prev && !isPlaying && loopShadow && !manualStopRef.current && !finished && segment) {
      const timer = setTimeout(() => {
        if (!manualStopRef.current) playSegment();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, loopShadow, finished, segment, playSegment]);

  // Play each sentence as soon as it comes up, and put the cursor in the answer box.
  useEffect(() => {
    if (!ready || finished || !segment) return;
    const timer = setTimeout(() => {
      if (micOnRef.current) return;
      play({ text: segment.text, clip: segment.clip, audioSrc: spec.audioSrc, rate: speed });
      inputRef.current?.focus();
    }, 250);
    return () => clearTimeout(timer);
    // Only when the sentence changes: changing speed should not restart playback by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segment?.id, finished, ready]);

  /** `reveal` shows the answer even when nothing (or only part of the sentence) has been typed. */
  const check = (reveal = false) => {
    if (!segment || result || (!reveal && !input.trim())) return;
    stop();
    const compared = compareWords(segment.text, input);
    const score = compared.extra.length > 0 && compared.score === 100 ? 99 : compared.score;
    setResult(compared);
    setAnswers((all) => ({ ...all, [segment.id]: input }));
    const updated = [...outcomes.filter((o) => o.segmentId !== segment.id), { segmentId: segment.id, score }];
    setOutcomes(updated);
    const done = groupsCompletedBy(spec, outcomes, updated);
    if (done.length) onItemsDone?.(done);
  };

  const { translation, retry: retryTranslation } = useTranslation(segment?.id, segment?.text, (!!result || practiceMode === 'shadowing') && !segment?.translation);

  const recordShadowScore = (score: number, viaMic: boolean) => {
    if (!segment) return;
    const outcome = { segmentId: segment.id, score, ...(!viaMic && { selfRated: true }) };
    const updated = [...outcomes.filter((o) => o.segmentId !== segment.id), outcome];
    setOutcomes(updated);
    const done = groupsCompletedBy(spec, outcomes, updated);
    if (done.length) onItemsDone?.(done);
  };

  const advanceShadow = () => {
    if (index < queue.length - 1) {
      goTo(index + 1);
    } else {
      stopAudio();
      setFinished(true);
    }
  };

  /** Shows another sentence, with its result if it was already answered. */
  const goTo = (to: number) => {
    stop();
    const target = queue[to];
    const typed = outcomes.some((o) => o.segmentId === target.id) ? answers[target.id] : undefined;
    setIndex(to);
    setInput(typed ?? '');
    setResult(typed === undefined ? null : compareWords(target.text, typed));
  };

  const retypeSentence = () => {
    setAnswers((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== segment?.id)));
    setInput('');
    setResult(null);
    // the box is only back once the result has gone
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const next = () => {
    if (!result) return;
    if (index < queue.length - 1) {
      goTo(index + 1);
    } else {
      stop();
      setFinished(true);
    }
  };

  const restart = (segments: PracticeSegment[]) => {
    setQueue(segments);
    setIndex(0);
    setInput('');
    setResult(null);
    // results of sentences not being redone are kept, so an item can still be scored as a whole
    setOutcomes((prev) => prev.filter((o) => !segments.some((s) => s.id === o.segmentId)));
    setAnswers((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !segments.some((s) => s.id === id))));
    setFinished(false);
  };

  const exit = () => {
    stop();
    clearSession(storageKey);
    onExit();
  };

  usePracticeKeys({
    enabled: !finished,
    onEnter: () => {
      if (practiceMode === 'dictation') (result ? next : check)();
    },
    onReplay: playSegment,
    onHint: () => {
      if (practiceMode === 'dictation' && !result && !hint.done) {
        hint.ask();
        inputRef.current?.focus();
      }
    },
    onPrev: () => {
      if (index > 0) goTo(index - 1);
    },
    onNext: () => {
      if (index < queue.length - 1) goTo(index + 1);
    },
  });

  // Start two lines tall and grow with what is typed, instead of leaving a big empty box
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [input, index, finished]);

  if (!ready) return null; // until the saved position is applied, so the first sentence does not flash

  if (finished) {
    const marked = outcomes.filter((o) => queue.some((s) => s.id === o.segmentId));
    const partOnlySubtitle = spec.subtitle?.replace(/\s*·\s*Câu\s+\d+.*$/i, '').trim();
    return (
      <PracticeSummary
        title={spec.title}
        subtitle={partOnlySubtitle}
        queue={queue}
        outcomes={outcomes}
        selfRated={marked.length > 0 && marked.every((o) => o.selfRated)}
        onExit={exit}
        onRestartAll={() => restart(spec.segments)}
        onRestartWeak={restart}
        unit="đoạn"
        typedFor={(s) => answers[s.id]}
        onReplay={(s) => play({ text: s.text, clip: s.clip, audioSrc: spec.audioSrc, rate: speed })}
      >
        <NotedWords
          compact
          name={spec.title}
          only={(note) => note.targetType === 'lesson' && queue.some((s) => spec.groups?.some((g) => g.segmentIds.includes(s.id) && note.targetId === `${g.id}/${s.id}`))}
        />
      </PracticeSummary>
    );
  }

  if (!segment) return null;
  const context = [tagLabel(segment.tag), speakerLabel(segment.speaker)].filter(Boolean);

  const words = input.trim() ? input.trim().split(/\s+/).length : 0;


  // sentence ids such as p1-q1-a repeat in every test; the group id says which test
  const noteFor = (segmentId: string) => {
    const group = spec.groups?.find((g) => g.segmentIds.includes(segmentId));
    return group && { type: 'lesson' as const, id: group.id + '/' + segmentId, name: spec.title, at: 0 };
  };

  return (
    <div className="w-full animate-fade-up">
      {/* one card: where you are, then listen, then write */}
      <section className="rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-md)]">
        <div className="px-5 pt-4 md:px-8 md:pt-5">
          <PracticeHeader title={spec.title} subtitle={[spec.subtitle, ...context].filter(Boolean).join(' · ')} position={index} total={queue.length} onExit={exit}>
            <div className="inline-flex rounded-full bg-[var(--border)] p-1" role="tablist" aria-label="Chế độ luyện tập">
              <button
                type="button"
                role="tab"
                aria-selected={practiceMode === 'dictation'}
                onClick={() => setPracticeMode('dictation')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
                  practiceMode === 'dictation' ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" /> Chép chính tả
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={practiceMode === 'shadowing'}
                onClick={() => setPracticeMode('shadowing')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
                  practiceMode === 'shadowing' ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Mic className="h-3.5 w-3.5" /> Shadowing
              </button>
            </div>
          </PracticeHeader>
          <ProgressTrack scores={queue.map((s) => outcomes.find((o) => o.segmentId === s.id)?.score)} current={index} onSelect={goTo} />
        </div>

        {/* Cân đối 12 cột: 7 cột trái / 5 cột phải */}
        <div className="mt-4 border-t border-[var(--border)] md:grid md:grid-cols-12">
        <div className="flex flex-col justify-between md:col-span-7">
        {/* Listen */}
        <div className="px-5 pt-4 md:px-7">
          {notice && <p role="status" className="mb-2 text-xs text-amber-600 dark:text-amber-400">{notice}</p>}

          <div
            className="relative flex items-center gap-3 rounded-2xl border border-[#E5C6CA] bg-white px-3 py-2.5 shadow-2xs md:gap-4 md:px-4"
            onKeyDown={(e) => e.key === 'Escape' && (speedOpen || volumeOpen) && (e.stopPropagation(), setSpeedOpen(false), setVolumeOpen(false))}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()} // the cursor stays in the answer box
              onClick={() => (isPlaying ? stopAudio() : playSegment())}
              disabled={micOn}
              aria-label={isPlaying ? 'Dừng phát' : 'Nghe câu này'}
              title="Nghe lại (Tab)"
              className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#8C2332] text-white transition-transform hover:scale-[1.03] disabled:opacity-40 ${focusRing}`}
            >
              {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>

            {isPlaying && (
              <span aria-hidden="true" className="hidden h-4 shrink-0 items-end gap-0.5 sm:inline-flex">
                <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332]" style={{ height: '55%' }} />
                <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332] [animation-delay:150ms]" style={{ height: '100%' }} />
                <span className="w-0.5 animate-pulse rounded-full bg-[#8C2332] [animation-delay:300ms]" style={{ height: '70%' }} />
              </span>
            )}

            <div
              role="slider"
              tabIndex={duration > 0 ? 0 : -1}
              aria-label="Vị trí âm thanh"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-disabled={duration === 0}
              onPointerDown={(e) => {
                if (duration === 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const rect = e.currentTarget.getBoundingClientRect();
                seek((e.clientX - rect.left) / rect.width);
              }}
              onPointerMove={(e) => {
                if (duration === 0 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const rect = e.currentTarget.getBoundingClientRect();
                seek((e.clientX - rect.left) / rect.width);
              }}
              onKeyDown={(e) => {
                if (duration === 0 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
                e.preventDefault();
                seek(progress + (e.key === 'ArrowRight' ? 0.1 : -0.1));
              }}
              className={`group relative flex h-6 min-w-0 flex-1 touch-none items-center rounded-full ${duration > 0 ? 'cursor-pointer' : ''} ${focusRing}`}
            >
              <div className="relative h-1.5 w-full rounded-full bg-[var(--border)]">
                {duration > 0 ? (
                  <>
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[var(--brand)]" style={{ width: `${progress * 100}%` }} />
                    <div
                      className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--brand)] bg-[var(--bg-card)] shadow-sm transition-transform group-hover:scale-110"
                      style={{ left: `${progress * 100}%` }}
                    />
                  </>
                ) : (
                  isPlaying && <div className="sf-wave-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--brand)]" />
                )}
              </div>
            </div>

            <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]" aria-hidden="true">
              {formatTime(progress * duration)}
              {duration > 0 && <span className="hidden sm:inline"> / {formatTime(duration)}</span>}
            </span>

            {/* Nút lặp câu cho cả Chép chính tả và Shadowing */}
            <button
              type="button"
              onClick={() => setLoopShadow((v) => !v)}
              aria-pressed={loopShadow}
              aria-label="Lặp lại câu"
              title={loopShadow ? 'Đang bật lặp lại câu' : 'Tự động lặp lại câu'}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${loopShadow ? 'bg-[var(--brand-light)] text-[var(--brand-text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'} ${focusRing}`}
            >
              <Repeat className="h-[18px] w-[18px]" />
            </button>

            {/* Nút đổi tốc độ nhanh */}
            <div className="hidden shrink-0 items-center gap-0.5 rounded-full bg-[var(--bg-subtle)] p-0.5 sm:flex" role="group" aria-label="Tốc độ phát">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => {
                    setSpeed(s);
                    setRate(s);
                  }}
                  className={`cursor-pointer rounded-full px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${focusRing} ${
                    speed === s ? 'bg-white text-[#9E2A3B] shadow-2xs' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s === 1 ? '1.0x' : `${s}x`}
                </button>
              ))}
            </div>

            <div className="relative hidden shrink-0 sm:block">
              <button
                type="button"
                onClick={() => {
                  setVolumeOpen((v) => !v);
                  setSpeedOpen(false);
                }}
                aria-label={`Âm lượng, đang ${Math.round(volume * 100)}%`}
                aria-haspopup="true"
                aria-expanded={volumeOpen}
                title="Âm lượng"
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}
              >
                {volume > 0 ? <Volume2 className="h-[18px] w-[18px]" /> : <VolumeX className="h-[18px] w-[18px]" />}
              </button>
              {volumeOpen && (
                <div role="group" aria-label="Chỉnh âm lượng" className="absolute right-0 top-full z-10 mt-2 flex w-max items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow-md)]">
                  <button
                    type="button"
                    onClick={() => setVolume(volume > 0 ? 0 : 1)}
                    className={`min-h-9 shrink-0 rounded-xl px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}
                  >
                    {volume > 0 ? 'Tắt tiếng' : 'Bật tiếng'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Âm lượng"
                    className="h-1.5 w-28 shrink-0 cursor-pointer accent-[var(--brand)]"
                  />
                </div>
              )}
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSpeedOpen((v) => !v);
                  setVolumeOpen(false);
                }}
                aria-label={`Tốc độ phát, đang ${speed}x`}
                aria-haspopup="true"
                aria-expanded={speedOpen}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}
              >
                <Settings className="h-[18px] w-[18px]" />
              </button>
              {speedOpen && (
                <div role="group" aria-label="Tốc độ phát" className="absolute right-0 top-full z-10 mt-2 w-36 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow-md)]">
                  {SPEEDS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={speed === s}
                      onClick={() => {
                        setSpeed(s);
                        setRate(s);
                        setSpeedOpen(false);
                      }}
                      className={`flex min-h-9 w-full items-center justify-between rounded-xl px-3 text-sm font-semibold tabular-nums ${focusRing} ${
                        speed === s ? 'bg-[var(--brand-light)] text-[var(--brand-text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {s}x {speed === s && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {practiceMode === 'shadowing' ? (
          <div className="md:col-span-12 lg:grid lg:grid-cols-[7fr_5fr] lg:grid-rows-[auto_auto_1fr]">
            <ShadowingPanel
              key={segment.id}
              segment={segment}
              note={noteFor(segment.id)}
              translation={segment.translation ?? translation}
              onRetryTranslation={retryTranslation}
              onScore={recordShadowScore}
              earlier={outcomes.find((o) => o.segmentId === segment.id)}
              onRecordingChange={changeMic}
              onNext={advanceShadow}
              onPrev={() => goTo(index - 1)}
              canPrev={index > 0}
              isLast={index >= queue.length - 1}
              stopAudio={stopAudio}
              onPlaySample={playSegment}
              samplePlaying={isPlaying}
            />
          </div>
        ) : (
        /* Write */
        <>
        <div className="px-5 pt-4 md:px-7">
          {!result ? (
            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <label htmlFor="dictation-input" className="text-sm font-semibold text-[#231F20]">Gõ lại câu bạn nghe được</label>
                <span className="text-xs tabular-nums text-zinc-500">{words} từ</span>
              </div>
              <CheckedTextarea
                id="dictation-input"
                inputRef={inputRef}
                value={input}
                onChange={setInput}
                target={segment.text}
                disabled={!!result}
                rows={2}
                box="px-4 py-2 text-base leading-6"
                wrapper="min-h-[56px] max-h-36"
                placeholder="Gõ những gì bạn nghe được..."
              />
              {hint.line}
            </div>
          ) : (
            <div className="rounded-xl border border-[#EFE4E4] bg-[#FCF6F7] px-4 py-2.5 text-sm text-[#231F20]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Câu bạn đã gõ</p>
              <p className="mt-0.5 font-medium">{input.trim() || <span className="italic text-zinc-400">(Chưa gõ)</span>}</p>
            </div>
          )}
        </div>

          <div data-testid="practice-actions" className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3 md:px-7">
            <div className="flex items-center gap-2 max-sm:contents">
              <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Đoạn trước" title="Đoạn trước" className={`${quietButton} !min-h-10 !px-3`}>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="ml-auto flex items-center gap-2 max-sm:contents">
              {result ? (
                <>
                  <button type="button" onClick={retypeSentence} className={`${quietButton} !min-h-10`}>Gõ lại</button>
                  <button type="button" onClick={next} className={`${primaryButton} !min-h-10 max-sm:w-full`}>
                    {index < queue.length - 1 ? 'Đoạn tiếp theo' : 'Xem kết quả'}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => { hint.ask(); inputRef.current?.focus(); }} disabled={hint.done} className={`${quietButton} !min-h-10`}>
                    <Lightbulb className="h-4 w-4" /> {hint.label}
                  </button>
                  <button type="button" onClick={() => check(true)} className={`${quietButton} !min-h-10 !border-transparent`}>
                    <Eye className="h-4 w-4" /> Xem đáp án
                  </button>
                  <button type="button" onClick={() => check()} disabled={!input.trim()} className={`${primaryButton} !min-h-10 max-sm:w-full`}>
                    Kiểm tra
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Khối Note phím tắt nổi bật */}
          <div className="px-5 pb-5 pt-4 md:px-7">
            <div className="rounded-2xl border border-[#E5C6CA] bg-gradient-to-br from-[#FBF0F2] to-[#F7E5E8] p-3.5">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="rounded-md bg-[#8C2332] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  NOTE · PHÍM TẮT
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs text-[#231F20] sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <kbd className="rounded-md border border-[#DFC7CA] bg-white px-2 py-0.5 font-sans text-[11px] font-bold text-[#8C2332] shadow-2xs">Tab</kbd>
                  <span>Nghe lại</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="rounded-md border border-[#DFC7CA] bg-white px-2 py-0.5 font-sans text-[11px] font-bold text-[#8C2332] shadow-2xs">Enter</kbd>
                  <span>Kiểm tra / Tiếp theo</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="rounded-md border border-[#DFC7CA] bg-white px-2 py-0.5 font-sans text-[11px] font-bold text-[#8C2332] shadow-2xs">Ctrl + H</kbd>
                  <span>Gợi ý từ</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="rounded-md border border-[#DFC7CA] bg-white px-2 py-0.5 font-sans text-[11px] font-bold text-[#8C2332] shadow-2xs">Alt + ←/→</kbd>
                  <span>Chuyển đoạn</span>
                </div>
              </div>
            </div>
          </div>
        </>
        )}
        </div>

        {practiceMode !== 'shadowing' && (
          <div className={`px-5 py-4 md:col-span-5 md:border-l md:border-[var(--border)] md:px-6 ${result ? '' : 'max-md:hidden'}`}>
            {result ? (
              <ResultView plain echo note={noteFor(segment.id)} result={result} typed={input} translation={segment.translation ?? translation} onRetryTranslation={retryTranslation} />
            ) : (
              <p className="flex h-full min-h-32 items-center justify-center text-center text-sm text-[var(--text-muted)]">Kết quả, từ vựng và nghĩa tiếng Việt sẽ hiện ở đây sau khi bạn bấm Kiểm tra.</p>
            )}
          </div>
        )}
        </div>
      </section>
    </div>
  );
}
