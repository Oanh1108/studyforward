"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Mic,
  Repeat,
  RotateCcw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
} from 'lucide-react';
import { compareWords, type WordComparison } from '@/lib/speechAudio';
import type { PracticeSegment } from './types';
import type { NoteTarget } from './SentenceNote';
import { Key, ResultView, focusRing, primaryButton, quietButton } from './PracticeParts';

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface ShadowingPanelProps {
  segment: PracticeSegment;
  note?: NoteTarget;
  translation?: string | null;
  onRetryTranslation: () => void;
  onScore: (score: number, viaMic: boolean) => void;
  onNext: () => void;
  onPrev: () => void;
  canPrev: boolean;
  isLast: boolean;
  onReplay: () => void;
  stopAudio: () => void;
  loop: boolean;
  onToggleLoop: () => void;
}

export function ShadowingPanel({
  segment,
  note,
  translation,
  onRetryTranslation,
  onScore,
  onNext,
  onPrev,
  canPrev,
  isLast,
  onReplay,
  stopAudio,
  loop,
  onToggleLoop,
}: ShadowingPanelProps) {
  const [hideText, setHideText] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [recording, setRecording] = useState(false);
  const [spoken, setSpoken] = useState('');
  const [result, setResult] = useState<WordComparison | null>(null);
  const [micAudioUrl, setMicAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [selfRating, setSelfRating] = useState<'good' | 'hard' | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const spokenRef = useRef('');
  const micUrlRef = useRef<string | null>(null);

  const cleanupRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore already-stopped recognition
      }
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecording();
      if (micUrlRef.current) URL.revokeObjectURL(micUrlRef.current);
    };
  }, [cleanupRecording]);

  const stopRecording = useCallback(() => {
    cleanupRecording();
    setRecording(false);
    const finalText = spokenRef.current.trim();
    if (finalText) {
      const compared = compareWords(segment.text, finalText);
      const score = compared.extra.length > 0 && compared.score === 100 ? 99 : compared.score;
      setResult(compared);
      onScore(score, true);
    }
  }, [cleanupRecording, onScore, segment.text]);

  const startRecording = async () => {
    if (recording) {
      stopRecording();
      return;
    }

    stopAudio();
    setMicError(null);
    setResult(null);
    setSelfRating(null);
    setSpoken('');
    spokenRef.current = '';
    if (micUrlRef.current) {
      URL.revokeObjectURL(micUrlRef.current);
      micUrlRef.current = null;
      setMicAudioUrl(null);
    }

    const RecCtor = getSpeechRecognitionCtor();
    const canMedia = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

    if (!RecCtor && !canMedia) {
      setMicError('Trình duyệt hiện tại chưa hỗ trợ ghi âm micro. Bạn vẫn có thể nghe lặp lại và tự đánh giá bên dưới.');
      return;
    }

    // Start MediaRecorder for self-playback when supported
    if (canMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        if (typeof MediaRecorder !== 'undefined') {
          chunksRef.current = [];
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            if (chunksRef.current.length > 0) {
              const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
              const url = URL.createObjectURL(blob);
              if (micUrlRef.current) URL.revokeObjectURL(micUrlRef.current);
              micUrlRef.current = url;
              setMicAudioUrl(url);
            }
          };
          recorder.start();
          recorderRef.current = recorder;
        }
      } catch {
        setMicError('Không truy cập được micro. Hãy cấp quyền micro cho trình duyệt rồi thử lại.');
        cleanupRecording();
        return;
      }
    }

    if (RecCtor) {
      try {
        const rec = new RecCtor();
        rec.lang = 'en-US';
        rec.continuous = true;
        rec.interimResults = true;
        let committed = '';
        rec.onresult = (ev) => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const part = ev.results[i][0]?.transcript ?? '';
            if (ev.results[i].isFinal) committed = `${committed} ${part}`.trim();
            else interim = `${interim} ${part}`.trim();
          }
          const merged = `${committed} ${interim}`.trim();
          spokenRef.current = merged;
          setSpoken(merged);
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setMicError('Quyền micro bị từ chối. Bạn có thể cấp quyền hoặc dùng nút tự đánh giá.');
          }
        };
        rec.onend = () => {
          // Wait for user to press Stop or keep final transcript
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // MediaRecorder still works for playback even if SpeechRecognition fails
      }
    }

    setRecording(true);
  };

  const handleSelfRate = (kind: 'good' | 'hard') => {
    cleanupRecording();
    setRecording(false);
    setSelfRating(kind);
    onScore(kind === 'good' ? 100 : 50, false);
    onNext();
  };

  return (
    <div className="space-y-4 border-t border-[var(--border)] px-5 pb-5 pt-5 md:px-8 md:pb-6 lg:flex lg:flex-col lg:justify-center lg:border-l lg:border-t-0 lg:p-8">
      {/* Transcript card for shadowing */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--brand-text)]">
            Câu mẫu để nói nhại (Shadowing)
          </span>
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
            <button
              type="button"
              onClick={() => setHideText((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}
            >
              {hideText ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideText ? 'Hiện chữ' : 'Ẩn chữ'}
            </button>
          </div>
        </div>

        {hideText ? (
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
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void startRecording()}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs transition-all cursor-pointer ${focusRing} ${
              recording
                ? 'bg-rose-600 text-white hover:bg-rose-700 animate-pulse'
                : 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)]'
            }`}
          >
            {recording ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                Dừng &amp; chấm điểm
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                {spoken ? 'Nói lại câu này' : 'Bấm để nói nhại'}
              </>
            )}
          </button>

          {micAudioUrl && !recording && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                <Volume2 className="h-3.5 w-3.5" /> Giọng của bạn:
              </span>
              <audio src={micAudioUrl} controls className="h-8 max-w-[200px]" />
            </div>
          )}
        </div>

        {(recording || spoken) && (
          <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              {recording ? 'Đang nghe bạn nói...' : 'Bạn đã nói'}
            </p>
            <p className="mt-1 font-medium text-[var(--text-primary)]">
              {spoken || '...'}
            </p>
          </div>
        )}

        {micError && (
          <p role="alert" className="flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{micError}</span>
          </p>
        )}
      </div>

      {result && (
        <ResultView
          note={note}
          result={result}
          typed={spoken}
          translation={segment.translation ?? translation}
          onRetryTranslation={onRetryTranslation}
        />
      )}

      {/* Footer controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canPrev}
            aria-label="Câu trước"
            title="Câu trước"
            className={`${quietButton} !px-3`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={onReplay} className={quietButton}>
            <RotateCcw className="h-4 w-4" /> Nghe lại <Key>Ctrl</Key>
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
          {!result ? (
            <>
              <button
                type="button"
                onClick={() => handleSelfRate('hard')}
                className={`${quietButton} ${selfRating === 'hard' ? '!border-amber-500 !text-amber-700' : ''}`}
              >
                <ThumbsDown className="h-4 w-4 text-amber-600" /> Còn khó
              </button>
              <button
                type="button"
                onClick={() => handleSelfRate('good')}
                className={primaryButton}
              >
                <ThumbsUp className="h-4 w-4" /> {isLast ? 'Đọc ổn · Kết thúc' : 'Đọc ổn · Tiếp'}
              </button>
            </>
          ) : (
            <button type="button" onClick={onNext} className={primaryButton}>
              <Check className="h-4 w-4" />
              {isLast ? 'Xem kết quả' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
