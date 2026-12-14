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
    <div className="space-y-4 px-5 pt-4 md:px-8 lg:col-start-1 lg:row-start-2">
      {/* Transcript card for shadowing */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
        {result ? (
          <>
            <p lang="en" className="flex flex-wrap gap-x-1.5 text-xl font-bold leading-relaxed sm:text-2xl">
              {result.words.map((word, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => bareWord(word.text) && void study.study(bareWord(word.text))}
                  title="Bấm để nghe từ này"
                  className={`cursor-pointer rounded px-0.5 hover:bg-[var(--brand-light)] ${focusRing} ${
                    word.status === 'wrong' && result.score > 0
                      ? 'bg-amber-100 text-amber-800 underline decoration-amber-500 decoration-2 underline-offset-4 dark:bg-amber-500/15 dark:text-amber-300'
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
              <p aria-live="polite" className="mt-1 text-sm text-[var(--text-secondary)]">
                <strong lang="en" className="text-[var(--text-primary)]">{study.word}</strong>{' '}
                {study.sound === undefined ? 'đang tra...' : study.sound?.ipa || 'chưa có phiên âm'}
              </p>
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
            className={`-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
          >
            {hideText ? <Eye className="h-[18px] w-[18px]" /> : <EyeOff className="h-[18px] w-[18px]" />}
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
            <button type="button" onClick={playMine} className={`${quietButton} !min-h-11 flex-1 justify-center`}>
              <Volume2 className="h-4 w-4" aria-hidden="true" /> Nghe giọng bạn
            </button>
            <button type="button" onClick={compare} disabled={isTranscribing} className={`${quietButton} !min-h-11 flex-1 justify-center`}>
              <Repeat className="h-4 w-4" aria-hidden="true" /> Mẫu rồi đến bạn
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
        </div>
      ) : (
        <div className="flex h-full min-h-32 flex-col items-center justify-center gap-3 text-center text-sm text-[var(--text-muted)]">
          <Mic className="h-8 w-8 opacity-40" aria-hidden="true" />
          {before && <p className="rounded-full bg-[var(--bg-subtle)] px-4 py-1.5 font-semibold text-[var(--text-secondary)]">{before}</p>}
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
          <p>Đọc to câu bên trái, điểm và chỗ cần sửa sẽ hiện ở đây.</p>
          <p className="text-xs">Chỉ lần đọc được chấm bằng mic mới tính vào tiến độ đề.</p>
        </div>
      )}
    </div>

      {/* Footer controls */}
      <div className={`flex flex-wrap items-center justify-between gap-2 ${actionsCell}`}>
        <div className="flex items-center">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canPrev}
            aria-label="Đoạn trước"
            title="Đoạn trước"
            className={`${quietButton} !px-3`}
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
            <button type="button" onClick={onNext} disabled={busy} className={passed ? primaryButton : quietButton}>
              {isLast ? 'Xem kết quả' : 'Đoạn tiếp theo'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
