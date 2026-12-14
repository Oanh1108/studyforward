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

  // Auto-loop current sentence in Shadowing mode when enabled
  useEffect(() => {
    const prev = wasPlayingRef.current;
    wasPlayingRef.current = isPlaying;
    if (prev && !isPlaying && loopShadow && practiceMode === 'shadowing' && !manualStopRef.current && !finished && segment) {
      const timer = setTimeout(() => {
        if (!manualStopRef.current) playSegment();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, loopShadow, practiceMode, finished, segment, playSegment]);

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
    return (
      <PracticeSummary
        title={spec.title}
        subtitle={spec.subtitle}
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
          <ProgressTrack scores={queue.map((s) => outcomes.find((o) => o.segmentId === s.id)?.score)} current={index} />
        </div>

        {/* wide screens: listen and do on the left, what came of it on the right, so nothing has to be scrolled to */}
        {/* wide screens: listen and do on the left, what came of it on the right, so nothing has to be scrolled to */}
        <div className="mt-4 border-t border-[var(--border)] lg:grid lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr]">
        {/* Listen */}
        <div className="px-5 pt-4 md:px-8 lg:col-start-1 lg:row-start-1">
          {notice && <p role="status" className="mb-2 text-xs text-amber-600 dark:text-amber-400">{notice}</p>}

          <div
            className="relative flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2.5 shadow-[var(--shadow-sm)] md:gap-4 md:px-4"
            onKeyDown={(e) => e.key === 'Escape' && (speedOpen || volumeOpen) && (e.stopPropagation(), setSpeedOpen(false), setVolumeOpen(false))}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()} // the cursor stays in the answer box
              onClick={() => (isPlaying ? stopAudio() : playSegment())}
              disabled={micOn}
              aria-label={isPlaying ? 'Dừng phát' : 'Nghe câu này'}
              title="Nghe lại (Ctrl)"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}
            >
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>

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

            {/* repeating is part of listening, so it sits with the sample */}
            {practiceMode === 'shadowing' && (
              <button
                type="button"
                onClick={() => setLoopShadow((v) => !v)}
                aria-pressed={loopShadow}
                aria-label="Lặp câu"
                title={loopShadow ? 'Đang lặp câu' : 'Lặp câu'}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${loopShadow ? 'bg-[var(--brand-light)] text-[var(--brand-text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'} ${focusRing}`}
              >
                <Repeat className="h-[18px] w-[18px]" />
              </button>
            )}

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
        ) : (
        /* Write */
        <>
        <div className="px-5 pt-4 md:px-8 lg:col-start-1 lg:row-start-2">
          {!result && (
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor="dictation-input" className="text-sm font-semibold text-[var(--text-primary)]">Gõ lại câu bạn nghe được</label>
              <span className="text-xs tabular-nums text-[var(--text-muted)]">{words} từ</span>
            </div>
            <CheckedTextarea
              id="dictation-input"
              inputRef={inputRef}
              value={input}
              onChange={setInput}
              target={segment.text}
              disabled={!!result}
              rows={2}
              box="px-4 py-3 text-xl leading-9"
              wrapper="min-h-24 max-h-56"
              placeholder="Gõ những gì bạn nghe được..."
            />
            {hint.line}
          </div>
          )}
        </div>

        <div className={`px-5 py-4 md:px-8 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:border-l lg:border-[var(--border)] ${result ? '' : 'max-lg:hidden'}`}>
          {result ? (
            <ResultView plain echo note={noteFor(segment.id)} result={result} typed={input} translation={segment.translation ?? translation} onRetryTranslation={retryTranslation} />
          ) : (
            <p className="flex h-full min-h-32 items-center justify-center text-center text-sm text-[var(--text-muted)]">Kết quả, từ vựng và nghĩa tiếng Việt sẽ hiện ở đây sau khi bạn bấm Kiểm tra.</p>
          )}
        </div>

          <div data-testid="practice-actions" className={`flex flex-wrap items-center justify-between gap-2 ${actionsCell}`}>
            <div className="flex items-center gap-2 max-sm:contents">
              <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Đoạn trước" title="Đoạn trước" className={`${quietButton} !px-3`}>
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
            <div className="ml-auto flex items-center gap-2 max-sm:contents">
              {result ? (
                <>
                  <button type="button" onClick={retypeSentence} className={quietButton}>Gõ lại</button>
                  <button type="button" onClick={next} className={`${primaryButton} max-sm:w-full`}>
                    {index < queue.length - 1 ? 'Đoạn tiếp theo' : 'Xem kết quả'}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => { hint.ask(); inputRef.current?.focus(); }} disabled={hint.done} className={quietButton}>
                    <Lightbulb className="h-4 w-4" /> {hint.label}
                  </button>
                  <button type="button" onClick={() => check(true)} className={`${quietButton} !border-transparent`}>
                    <Eye className="h-4 w-4" /> Xem đáp án
                  </button>
                  <button type="button" onClick={() => check()} disabled={!input.trim()} className={`${primaryButton} max-sm:w-full`}>
                    Kiểm tra
                  </button>
                </>
              )}
            </div>
          </div>
        </>
        )}
        </div>
      </section>
    </div>
  );
}
