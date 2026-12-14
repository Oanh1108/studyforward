"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { speakingApi } from '@/lib/speakingApi';
import { SilentRecordingError, getWhisperState, preloadWhisper, subscribeWhisper, transcribeLocally } from '@/lib/localWhisper';
import { pickMicrophone } from '@/lib/microphone';
import { errorMessage } from '@/lib/errors';

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
// Only skip recordings that are practically empty; quiet audio is still worth transcribing.
const MIN_AUDIO_BYTES = 200;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Records the microphone while the user speaks and transcribes it on the device (Whisper).
 * The user decides when to stop: `finalTranscript` is only set after they tap stop.
 * The browser's built-in SpeechRecognition is deliberately not used: it always opens the system
 * default input, which on some PCs is a silent virtual device, and the app cannot choose another.
 */
export interface SpeechCaptureOptions {
  /** 'server' asks the AI service first (more accurate on a learner's accent) and falls back to the on-device model; 'local' is the reverse. */
  engine?: 'local' | 'server';
  /** The message being answered, sent as a hint for words that sound alike. Only used by the server. */
  context?: () => string | undefined;
}

export function useSpeechCapture(language: string, preload = false, options?: SpeechCaptureOptions) {
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [supported, setSupported] = useState(true);
  const [whisperState, setWhisperState] = useState(getWhisperState());
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  // Bumped on every start/stop so late async steps from an abandoned attempt can bail out.
  const attemptRef = useRef(0);
  // the last recording, to free it when the screen using it goes away
  const urlRef = useRef<string | null>(null);
  useEffect(() => {
    urlRef.current = recordingUrl;
  }, [recordingUrl]);

  // Warm up the on-device model while the user is on the speaking step.
  useEffect(() => {
    if (preload) preloadWhisper().catch(() => {});
  }, [preload]);

  useEffect(() => subscribeWhisper(() => setWhisperState(getWhisperState())), []);

  const releaseMedia = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLevel(0);
  };

  useEffect(() => {
    setSupported(!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
    return () => {
      attemptRef.current++;
      releaseMedia();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const openStream = async (): Promise<MediaStream> => {
    const processing = { autoGainControl: true, noiseSuppression: true, echoCancellation: false };
    const deviceId = await pickMicrophone();
    if (deviceId) {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId }, ...processing } });
      } catch {
        // fall through to the browser default
      }
    }
    return navigator.mediaDevices.getUserMedia({ audio: processing });
  };

  const start = useCallback(async () => {
    const attempt = ++attemptRef.current;
    setFinalTranscript(null);
    setError(null);
    setIsRecording(true);

    try {
      const stream = await openStream();
      if (attempt !== attemptRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const mimeType = MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start();
      recorderRef.current = recorder;

      // Live level meter so the user can see the microphone is picking them up.
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let shownAt = 0;
      let loudest = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
        loudest = Math.max(loudest, peak);
        if (performance.now() - shownAt >= 100) {
          setLevel(Math.min(1, loudest / 64));
          shownAt = performance.now();
          loudest = 0;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (attempt !== attemptRef.current) return;
      setError('Không mở được micro. Hãy cho phép micro cho trang này (biểu tượng ổ khóa trên thanh địa chỉ) rồi thử lại.');
      setIsRecording(false);
    }
  }, []);

  const stop = useCallback(async () => {
    const attempt = ++attemptRef.current;
    setIsRecording(false);
    // set at once, so nothing takes the moment before the audio is ready for an idle microphone
    setIsTranscribing(true);

    const recorder = recorderRef.current;
    const blob = await new Promise<Blob | null>((resolve) => {
      const done = (type: string) => resolve(chunksRef.current.length ? new Blob(chunksRef.current, { type }) : null);
      if (!recorder || recorder.state === 'inactive') return done(recorder?.mimeType || 'audio/webm');
      recorder.onstop = () => done(recorder.mimeType || 'audio/webm');
      recorder.stop();
    });
    // cancelled, or a new recording started, while the last piece was being written
    if (attempt !== attemptRef.current) return;
    recorderRef.current = null;
    releaseMedia();

    setRecordingUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return blob ? URL.createObjectURL(blob) : null;
    });

    if (!blob || blob.size < MIN_AUDIO_BYTES) {
      setError('Chưa ghi được âm thanh. Hãy bấm mic, đọc to câu trên vài giây rồi bấm lần nữa để dừng.');
      setIsTranscribing(false);
      return;
    }

    try {
      let text = '';
      const viaServer = async () => speakingApi.transcribeAudio(await blobToBase64(blob), blob.type, language, optionsRef.current?.context?.());
      if (optionsRef.current?.engine === 'server') {
        try {
          text = await viaServer();
        } catch {
          // the service is busy or unreachable: the on-device model still works offline
          text = (await transcribeLocally(blob, language)).text;
        }
      } else {
        try {
          text = (await transcribeLocally(blob, language)).text;
        } catch (err) {
          if (err instanceof SilentRecordingError) throw err;
          // On-device model unavailable: fall back to the server.
          text = await viaServer();
        }
      }
      if (attempt !== attemptRef.current) return;
      if (text.trim()) setFinalTranscript(text.trim());
      else setError('Chưa nghe rõ giọng nói trong bản ghi. Hãy bấm nghe lại bản ghi bên dưới: nếu chỉ thấy tiếng ồn hoặc im lặng thì micro chưa thu được giọng bạn.');
    } catch (err) {
      if (attempt !== attemptRef.current) return;
      setError(
        err instanceof SilentRecordingError
          ? `Micro gần như không thu được tiếng (mức ${(err.levels.peak * 100).toFixed(1)}%). Hãy kiểm tra micro đang chọn, tăng âm lượng micro trong Windows rồi thử lại.`
          : errorMessage(err, 'Không thể nhận diện giọng nói lúc này. Hãy thử lại.'),
      );
    } finally {
      setIsTranscribing(false);
    }
  }, [language]);

  /** Throws the recording or the transcription under way away. */
  const cancel = useCallback(() => {
    attemptRef.current++;
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    releaseMedia();
    setIsRecording(false);
    setIsTranscribing(false);
  }, []);

  const toggle = useCallback(() => (isRecording ? stop() : start()), [isRecording, start, stop]);

  return {
    isRecording, isTranscribing, finalTranscript, error, level, supported, toggle, start, stop, cancel,
    modelStatus: whisperState.status, modelProgress: whisperState.progress, recordingUrl,
  };
}
