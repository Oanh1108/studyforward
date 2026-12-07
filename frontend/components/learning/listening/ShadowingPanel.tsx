"use client";

/** Record yourself saying the sentence and compare by ear. The recording lives only until the sentence changes. */

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2 } from 'lucide-react';
import { focusRing } from '../dictation/PracticeParts';

export function ShadowingPanel({ text, onRecordingStart }: { text: string; onRecordingStart: () => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const goneRef = useRef(false);

  const release = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state !== 'inactive') recorder.stop();
    recorder.stream.getTracks().forEach((t) => t.stop());
  };

  // Moving to another sentence (this panel is remounted) lets go of the microphone.
  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
      release();
    };
  }, []);
  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    [audioUrl],
  );

  const start = async () => {
    setError(null);
    onRecordingStart();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (goneRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (!goneRef.current) setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })));
      };
      recorderRef.current = recorder;
      recorder.start();
      setAudioUrl(null);
      setIsRecording(true);
    } catch {
      setError('Không dùng được micro. Hãy cấp quyền micro cho trang hoặc kiểm tra thiết bị.');
    }
  };

  const stop = () => {
    release();
    setIsRecording(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[var(--brand-light)] p-5">
        <p className="mb-1 text-xs font-semibold text-[var(--brand-text)]">Đọc theo câu này</p>
        <p className="text-xl leading-relaxed text-[var(--text-primary)]">{text}</p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">{error}</p>}

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] p-4">
        <button
          type="button"
          onClick={isRecording ? stop : start}
          aria-label={isRecording ? 'Dừng ghi âm' : 'Bắt đầu ghi âm'}
          className={`flex h-14 w-14 items-center justify-center rounded-full ${focusRing} ${isRecording ? 'animate-pulse bg-rose-600 text-white' : 'bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-95'}`}
        >
          {isRecording ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-6 w-6" />}
        </button>
        <p className="text-center text-sm text-[var(--text-secondary)]">
          {isRecording ? 'Đang ghi âm, bấm để dừng' : audioUrl ? 'Nghe lại và so với giọng trong video' : 'Bấm để ghi âm giọng của bạn'}
        </p>
        {audioUrl && (
          <div className="flex w-full items-center gap-2">
            <audio src={audioUrl} controls className="h-10 min-w-0 flex-1" />
            <button type="button" onClick={() => setAudioUrl(null)} aria-label="Xóa bản ghi" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
        <p className="text-center text-xs text-[var(--text-muted)]">Bản ghi không được lưu lại.</p>
      </div>
    </div>
  );
}
