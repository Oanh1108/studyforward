"use client";

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Repeat,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { compareWords } from '@/lib/speechAudio';
import { PASS_SCORE } from '@/lib/dictation/progress';
import { bareWord } from '@/lib/dictation/words';
import { useWordStudy } from './SentenceWords';
import { WordPopover } from './WordPopover';
import { useSpeechCapture } from '../useSpeechCapture';
import type { PracticeSegment, SegmentOutcome } from './types';
import type { NoteTarget } from './SentenceNote';
import { ResultView, focusRing, primaryButton, quietButton, actionsCell } from './PracticeParts';

interface ShadowingPanelProps {
  segment: PracticeSegment;
  note?: NoteTarget;
  translation?: string | null;
  onRetryTranslation: () => void;
  onScore: (score: number, viaMic: boolean) => void;
  /** The mark this sentence already has, so moving on again does not overwrite it. */
  earlier?: SegmentOutcome;
  /** While true the sample must stay silent, or the microphone records it instead of the learner. */
  onRecordingChange: (recording: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
  canPrev: boolean;
  isLast: boolean;
  stopAudio: () => void;
  onPlaySample: () => void;
  samplePlaying: boolean;
}

export function ShadowingPanel({
  segment,
  note,
  translation,
  onRetryTranslation,
  onScore,
  earlier,
  onRecordingChange,
  onNext,
  onPrev,
  canPrev,
  isLast,
  stopAudio,
  onPlaySample,
  samplePlaying,
}: ShadowingPanelProps) {
  const [hideText, setHideText] = useState(false);
  // the same recorder and on-device recognition as the rest of the app: the browser's own SpeechRecognition
  // often hears nothing, and then there is nothing to score
  const speech = useSpeechCapture('en', true);
  const { isRecording: recording, isTranscribing, finalTranscript: spoken, error: micError, recordingUrl } = speech;
  const busy = recording || isTranscribing;

  const result = spoken ? compareWords(segment.text, spoken) : null;

  // the card passes new callbacks on every render; the effects below only want the latest ones
  const latest = useRef({ onScore, onRecordingChange, onNext });
  useEffect(() => {
    latest.current = { onScore, onRecordingChange, onNext };
  });

  useEffect(() => {
    if (!spoken) return;
    const compared = compareWords(segment.text, spoken);
    latest.current.onScore(compared.extra.length > 0 && compared.score === 100 ? 99 : compared.score, true);
  }, [spoken, segment.text]);

  useEffect(() => {
    latest.current.onRecordingChange(recording);
    return () => latest.current.onRecordingChange(false);
  }, [recording]);

  // on a narrow screen the result comes under the microphone: bring it up if it landed below the fold
  const resultRef = useRef<HTMLDivElement>(null);
  const hasResult = !!result;
  useEffect(() => {
    if (hasResult) resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [hasResult]);

  // what happened the last time, when this sentence is opened again
  const before = !earlier
    ? null
    : !earlier.selfRated
      ? `Lần trước: đọc đúng ${earlier.score}%`
      : earlier.score >= 100
        ? 'Lần trước: bạn tự đánh giá đọc ổn'
        : 'Lần trước: bạn đánh dấu còn khó';

  // Enter moves on, as it does after checking a dictation; a focused button keeps its own Enter
  const canMoveOn = !busy && (!!result || earlier !== undefined);
  useEffect(() => {
    if (!canMoveOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.shiftKey || e.target !== document.body) return;
      e.preventDefault();
      latest.current.onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canMoveOn]);

  const meaning = segment.translation ?? translation;
  const passed = !!result && result.score >= PASS_SCORE;
  const study = useWordStudy();
  const cardRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<{ x: number; width: number } | null>(null);

  // "sample, then me": the learner's take starts when the sample stops
  const mineRef = useRef<HTMLAudioElement>(null);
  const comparing = useRef<'off' | 'asked' | 'sample'>('off');
  const playMine = () => {
    comparing.current = 'off';
    stopAudio(); // also keeps a looping sample from talking over it
    const mine = mineRef.current;
    if (!mine) return;
    mine.currentTime = 0;
    mine.play().catch(() => {});
  };
  const compare = () => {
    mineRef.current?.pause();
    comparing.current = 'asked';
    onPlaySample();
  };
  useEffect(() => {
    if (samplePlaying) {
      if (comparing.current === 'asked') comparing.current = 'sample';
    } else if (comparing.current === 'sample') {
      playMine();
    }
    // only the sample starting or stopping matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samplePlaying]);

  const toggleRecording = () => {
    if (!recording) {
      stopAudio();
      comparing.current = 'off';
      mineRef.current?.pause();
      // said before the microphone opens, so a replay already queued cannot slip into the recording
      onRecordingChange(true);
    }
    void speech.toggle();
  };

  const handleSelfRate = (kind: 'good' | 'hard') => {
    onScore(kind === 'good' ? 100 : 50, false);
    onNext();
  };

  return (
    <>
    <div className="space-y-3 px-5 pt-3 md:px-8 lg:col-start-1 lg:row-start-2">
      {/* Transcript card for shadowing */}
      <div ref={cardRef} className="relative rounded-2xl border border-[#E5C6CA] bg-white p-4 shadow-2xs dark:border-[var(--border)] dark:bg-[var(--bg-subtle)]">
        <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
        {result ? (
          <>
            <p lang="en" className="flex flex-wrap gap-x-1.5 text-xl font-bold leading-relaxed sm:text-2xl">
              {result.words.map((word, i) => (
                <button
                  key={i}
                  type="button"
                  data-word-button
                  onClick={(e) => {
                    const bare = bareWord(word.text);
                    if (!bare) return;
                    // where the card should point: the middle of the word, measured from the left edge of the card
                    const w = e.currentTarget.getBoundingClientRect();
                    const c = cardRef.current?.getBoundingClientRect();
                    if (c) setAnchor({ x: w.left + w.width / 2 - c.left, width: c.width });
                    void study.study(bare);
                  }}
                  title="Bấm để nghe từ này"
                  className={`cursor-pointer rounded px-0.5 ${study.word === bareWord(word.text) ? 'bg-[var(--brand-light)]' : 'hover:bg-[var(--bg-subtle)]'} ${focusRing} ${
                    word.status === 'wrong' && result.score > 0
                      ? 'text-amber-800 underline decoration-amber-500 decoration-2 underline-offset-4 dark:text-amber-300'
                      : word.status === 'correct'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-[var(--text-primary)]'
                  }`}
                >
                  {word.text}
                  {word.status === 'wrong' && result.score > 0 && <span className="sr-only"> (chưa đúng)</span>}
                </button>
              ))}
            </p>
            {study.word && (
              <WordPopover
                key={study.word}
                word={study.word}
                sentence={segment.text}
                translation={segment.translation ?? translation}
                study={study}
                anchor={anchor}
                onClose={study.clear}
              />
            )}
          </>
        ) : hideText ? (
          <p className="py-2 text-sm italic text-[var(--text-muted)]">
            Đang ẩn chữ để luyện nghe và nhại theo trí nhớ. Bấm con mắt để xem lại.
          </p>
        ) : (
          <p lang="en" className="text-xl font-bold leading-relaxed text-[var(--text-primary)] sm:text-2xl">
            {segment.text}
          </p>
        )}

        </div>
        {!result && (
          <button
            type="button"
            onClick={() => setHideText((v) => !v)}
            aria-label={hideText ? 'Hiện chữ' : 'Ẩn chữ'}
            title={hideText ? 'Hiện chữ' : 'Ẩn chữ'}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
          >
            {hideText ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span>{hideText ? 'Hiện chữ' : 'Ẩn chữ'}</span>
          </button>
        )}
        </div>

        {/* a narrow screen has no right column before the score, so the meaning sits here */}
        {!result && meaning && <p className="mt-1.5 text-sm text-[var(--text-secondary)] lg:hidden">{meaning}</p>}
      </div>

      {/* Mic control + live transcript */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5 text-center">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()} // so that Enter still means "next" after speaking
            onClick={toggleRecording}
            disabled={isTranscribing || !speech.supported}
            className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs transition-all cursor-pointer disabled:cursor-default disabled:opacity-60 ${focusRing} ${
              recording
                ? 'bg-rose-600 text-white hover:bg-rose-700 animate-pulse'
                : passed
                  ? 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--brand)]'
                  : 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)]'
            }`}
          >
            {recording ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                Dừng &amp; chấm điểm
              </>
            ) : isTranscribing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang chấm...
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                {spoken ? 'Nói lại câu này' : 'Bấm để nói nhại'}
              </>
            )}
          </button>
          {before && !recordingUrl && !busy && <p className="text-sm text-[var(--text-secondary)] lg:hidden">{before}</p>}
        </div>

        {recordingUrl && !recording && (
          <div role="group" aria-label="Nghe lại" className="flex flex-wrap gap-2">
            <audio ref={mineRef} src={recordingUrl} />
            <button type="button" onClick={playMine} className={`${quietButton} !min-h-9 !px-3.5 !text-[13px]`}>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Nghe giọng bạn
            </button>
            <button type="button" onClick={compare} disabled={isTranscribing} className={`${quietButton} !min-h-9 !px-3.5 !text-[13px]`}>
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" /> Mẫu rồi đến bạn
            </button>
          </div>
        )}

        {recording && (
          // moves with the voice, so a silent microphone is noticed at once
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-100" style={{ width: `${Math.round(speech.level * 100)}%` }} />
          </div>
        )}

        {isTranscribing && (
          <p role="status" className="text-sm font-medium text-[var(--text-secondary)]">
            {speech.modelStatus === 'loading'
              ? `Đang tải bộ nhận diện (chỉ lần đầu) ${Math.round(speech.modelProgress)}%`
              : 'Đang nhận diện giọng đọc...'}
          </p>
        )}

        {micError && (
          <p role="alert" className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{micError}</span>
          </p>
        )}
      </div>
    </div>

    {/* beside the sentence from the start, so nothing moves when the score arrives */}
    <div className={`px-5 py-4 md:px-8 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:border-l lg:border-[var(--border)] ${result ? '' : 'max-lg:hidden'}`}>
      {result ? (
        <div ref={resultRef} className="scroll-mb-28">
          <ResultView
            plain
            note={note}
            result={result}
            typed={spoken ?? ''}
            spoken
            translation={segment.translation ?? translation}
            onRetryTranslation={onRetryTranslation}
          />
          <p className="mt-4 rounded-xl bg-[var(--brand-light)] px-3 py-2 text-[13px] text-[var(--brand-text)]">
            Mẹo: bấm vào từng từ trong câu bên trái để nghe và xem phiên âm.
          </p>
        </div>
      ) : (
        <div className="flex h-full min-h-32 flex-col items-center justify-center gap-3 text-center text-sm text-[var(--text-muted)]">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-text)]" aria-hidden="true">
            <Mic className="h-7 w-7" />
          </span>
          {before && <p className="rounded-full border border-[var(--brand)]/30 bg-[var(--brand-light)] px-4 py-1.5 font-bold text-[var(--brand-text)]">{before}</p>}
          <div className="max-w-md space-y-1">
            <p className="text-xs font-semibold">Nghĩa tiếng Việt</p>
            {meaning === undefined ? (
              <p>Đang dịch...</p>
            ) : meaning === null ? (
              <p className="text-[var(--text-secondary)]">
                Chưa dịch được.{' '}
                <button type="button" onClick={onRetryTranslation} className="font-semibold text-[var(--brand-text)] hover:underline">
                  Thử lại
                </button>
              </p>
            ) : (
              <p className="text-base text-[var(--text-primary)]">{meaning}</p>
            )}
          </div>
          <p className="text-sm text-[var(--text-secondary)]">Đọc to câu bên trái, điểm và chỗ cần sửa sẽ hiện ở đây.</p>
          <p className="text-[13px] text-[var(--text-secondary)]">Chỉ lần đọc được chấm bằng mic mới tính vào tiến độ đề.</p>
        </div>
      )}
    </div>

      {/* Footer controls */}
      <div className={`flex flex-wrap items-center justify-between gap-2 ${actionsCell} !pt-3`}>
        <div className="flex items-center">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canPrev}
            aria-label="Đoạn trước"
            title="Đoạn trước"
            className={`${quietButton} !border-transparent !px-3 !text-[var(--text-primary)] disabled:!opacity-60`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {!result && earlier === undefined ? (
            <>
              <button
                type="button"
                onClick={() => handleSelfRate('hard')}
                disabled={busy}
                className={`${quietButton} max-sm:!px-3`}
              >
                <ThumbsDown className="h-4 w-4 text-amber-600" /> Còn khó
              </button>
              <button
                type="button"
                onClick={() => handleSelfRate('good')}
                disabled={busy}
                className={`${quietButton} max-sm:!px-3`}
              >
                <ThumbsUp className="h-4 w-4" /> {isLast ? 'Đọc ổn · Kết thúc' : 'Đọc ổn · Tiếp'}
              </button>
            </>
          ) : (
            <button type="button" onClick={onNext} disabled={busy} className={passed ? primaryButton : `${quietButton} !border-[var(--brand)] !text-[var(--brand-text)] font-bold`}>
              {isLast ? 'Xem kết quả' : 'Đoạn tiếp theo'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
