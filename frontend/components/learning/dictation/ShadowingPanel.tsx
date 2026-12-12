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
import { ResultView, focusRing, primaryButton, quietButton, actionsCell, Key } from './PracticeParts';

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
  loop: boolean;
  onToggleLoop: () => void;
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
  loop,
  onToggleLoop,
}: ShadowingPanelProps) {
  const [hideText, setHideText] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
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

  // the result appears under the microphone: bring it up if it landed below the fold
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
      <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
        <div className="mb-2 flex items-center justify-end gap-2">
          <div className="flex items-center gap-1.5">
            {(segment.translation || translation) && (
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className={`rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
              >
                {showTranslation ? 'Ẩn nghĩa' : 'Xem nghĩa'}
              </button>
            )}
            {!result && (
              <button
                type="button"
                onClick={() => setHideText((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
              >
                {hideText ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {hideText ? 'Hiện chữ' : 'Ẩn chữ'}
              </button>
            )}
          </div>
        </div>

        {result ? (
          <>
            <p lang="en" className="flex flex-wrap gap-x-1.5 text-lg font-bold leading-relaxed sm:text-xl">
              {result.words.map((word, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => bareWord(word.text) && void study.study(bareWord(word.text))}
                  title="Bấm để nghe từ này"
                  className={`cursor-pointer rounded px-0.5 hover:bg-[var(--brand-light)] ${focusRing} ${
                    word.status === 'wrong'
                      ? 'bg-amber-100 text-amber-800 underline decoration-amber-500 decoration-2 underline-offset-4 dark:bg-amber-500/15 dark:text-amber-300'
                      : word.status === 'correct'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-[var(--text-primary)]'
                  }`}
                >
                  {word.text}
                  {word.status === 'wrong' && <span className="sr-only"> (chưa đúng)</span>}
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
            Đang ẩn chữ để luyện nghe và nhại theo trí nhớ. Bấm &ldquo;Hiện chữ&rdquo; nếu cần xem lại.
          </p>
        ) : (
          <p className="text-lg font-bold leading-relaxed text-[var(--text-primary)] sm:text-xl">
            {segment.text}
          </p>
        )}

        {showTranslation && (segment.translation ?? translation) && (
          <p className="mt-2 border-t border-[var(--border)]/70 pt-2 text-sm text-[var(--text-secondary)]">
            {segment.translation ?? translation}
          </p>
        )}
      </div>

      {/* Mic control + live transcript */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col items-start gap-1.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()} // so that Enter still means "next" after speaking
            onClick={toggleRecording}
            disabled={isTranscribing || !speech.supported}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs transition-all cursor-pointer disabled:cursor-default disabled:opacity-60 ${focusRing} ${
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
          {!recordingUrl && !recording && !isTranscribing && (
            <>
              {before && <p className="text-sm font-semibold text-[var(--text-secondary)]">{before}</p>}
              <p className="text-[11px] text-[var(--text-muted)]">Chỉ lần đọc được chấm bằng mic mới tính vào tiến độ đề.</p>
            </>
          )}
          </div>

          {recordingUrl && !recording && (
            <div className="flex flex-wrap items-center gap-2">
              <audio ref={mineRef} src={recordingUrl} />
              <button type="button" onClick={playMine} className={`${quietButton} !min-h-11 !px-4`}>
                <Volume2 className="h-4 w-4" aria-hidden="true" /> Nghe giọng bạn
              </button>
              <button type="button" onClick={compare} disabled={isTranscribing} className={`${quietButton} !min-h-11 !px-4`}>
                <Repeat className="h-4 w-4" aria-hidden="true" /> Nghe mẫu rồi nghe bạn
              </button>
            </div>
          )}
        </div>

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

      {result && (
        <div ref={resultRef} className="scroll-mb-28 border-t border-[var(--border)] pt-2">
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
      )}
    </div>

      {/* Footer controls */}
      <div className={`flex flex-wrap items-center justify-between gap-2 ${actionsCell}`}>
        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={onToggleLoop}
            aria-pressed={loop}
            className={`${quietButton} ${loop ? '!border-[var(--brand)] !bg-[var(--brand-light)] !text-[var(--brand-text)]' : ''}`}
          >
            <Repeat className="h-4 w-4" /> {loop ? 'Đang lặp' : 'Lặp câu'}
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!result && earlier === undefined ? (
            <>
              <button
                type="button"
                onClick={() => handleSelfRate('hard')}
                disabled={busy}
                className={quietButton}
              >
                <ThumbsDown className="h-4 w-4 text-amber-600" /> Còn khó
              </button>
              <button
                type="button"
                onClick={() => handleSelfRate('good')}
                disabled={busy}
                className={quietButton}
              >
                <ThumbsUp className="h-4 w-4" /> {isLast ? 'Đọc ổn · Kết thúc' : 'Đọc ổn · Tiếp'}
              </button>
            </>
          ) : (
            <button type="button" onClick={onNext} disabled={busy} className={passed ? primaryButton : quietButton}>
              {isLast ? 'Xem kết quả' : 'Đoạn tiếp theo'} <Key onBrand={passed}>Enter</Key>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
