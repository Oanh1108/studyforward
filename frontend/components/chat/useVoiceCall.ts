"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { createEndpointer, speechChunks } from '@/lib/voiceCall';

export type CallState = 'off' | 'listening' | 'thinking' | 'speaking' | 'feedback';

interface SpeechLike {
  isRecording: boolean;
  isTranscribing: boolean;
  finalTranscript: string | null;
  error: string | null;
  level: number;
  supported: boolean;
  toggle: () => void | Promise<void>;
}

/**
 * A hands-free call with the tutor: it listens, sends what you said as soon as you stop, speaks the answer, then listens
 * again. When there is something to correct it waits instead (state "feedback", microphone off) until `resume`.
 * `reply` sends the text and gives back the tutor's English answer (null when it failed) and whether to wait.
 */
export function useVoiceCall(speech: SpeechLike, reply: (text: string) => Promise<{ answer: string | null; hold: boolean }>) {
  const [state, setState] = useState<CallState>('off');
  const [heard, setHeard] = useState('');
  const [notice, setNotice] = useState('');
  const holdRef = useRef(false);
  const stateRef = useRef<CallState>('off');
  const speechRef = useRef(speech);
  const replyRef = useRef(reply);
  const levelRef = useRef(0);
  const endpointer = useRef(createEndpointer());
  const listenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Every call and every spoken answer gets a number; a late callback from an earlier one does nothing.
  const callId = useRef(0);

  useEffect(() => {
    speechRef.current = speech;
    replyRef.current = reply;
    levelRef.current = speech.level;
  });

  const go = (next: CallState) => {
    stateRef.current = next;
    setState(next);
  };

  const supportedVoice = typeof window !== 'undefined' && 'speechSynthesis' in window;

  /** Begin recording the next thing the person says, after a short beat. */
  const listen = useCallback((delay = 250) => {
    if (listenTimer.current) clearTimeout(listenTimer.current);
    const id = callId.current;
    listenTimer.current = setTimeout(() => {
      if (id !== callId.current || stateRef.current !== 'listening') return;
      const s = speechRef.current;
      if (s.isRecording || s.isTranscribing) return;
      endpointer.current = createEndpointer();
      void s.toggle();
    }, delay);
  }, []);

  const speak = useCallback((text: string) => {
    const id = callId.current;
    let done = false;
    const back = () => {
      if (done) return;
      done = true;
      if (id !== callId.current || stateRef.current === 'off') return;
      if (holdRef.current) return go('feedback');
      go('listening');
      listen(200);
    };
    if (!supportedVoice) return back();
    const chunks = speechChunks(text);
    if (!chunks.length) return back();
    go('speaking');
    window.speechSynthesis.cancel();
    chunks.forEach((piece, i) => {
      const u = new SpeechSynthesisUtterance(piece);
      u.lang = 'en-US';
      u.rate = 0.95;
      if (i === chunks.length - 1) {
        u.onend = back;
        u.onerror = back;
      }
      window.speechSynthesis.speak(u);
    });
    // some browsers never report the end of an utterance (no voice installed, tab in the background): do not hang the call
    setTimeout(back, Math.max(4000, text.length * 110 + 3000));
  }, [listen, supportedVoice]);

  /** Send what was said and speak the answer. */
  const deliver = useCallback((text: string) => {
    const id = callId.current;
    holdRef.current = false;
    setHeard(text);
    setNotice('');
    go('thinking');
    void replyRef.current(text).then(({ answer, hold }) => {
      if (id !== callId.current || stateRef.current === 'off') return;
      if (answer) {
        holdRef.current = hold;
        speak(answer);
      } else {
        setNotice('Chưa nhận được câu trả lời. Mình nghe lại nhé.');
        go('listening');
        listen(600);
      }
    });
  }, [speak, listen]);

  /** Back to talking after looking at a correction. */
  const resume = useCallback(() => {
    if (stateRef.current !== 'feedback') return;
    holdRef.current = false;
    setHeard('');
    go('listening');
    listen(100);
  }, [listen]);

  const end = useCallback(() => {
    callId.current++;
    if (listenTimer.current) clearTimeout(listenTimer.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    const wasListening = stateRef.current === 'listening';
    go('off');
    setHeard('');
    if (wasListening && speechRef.current.isRecording) void speechRef.current.toggle();
  }, []);

  const start = useCallback(() => {
    if (stateRef.current !== 'off' || !speechRef.current.supported) return;
    callId.current++;
    setHeard('');
    setNotice('');
    go('listening');
    listen(100);
  }, [listen]);

  /** Cut the tutor off mid-sentence and speak. */
  const interrupt = useCallback(() => {
    if (stateRef.current !== 'speaking') return;
    callId.current++;
    window.speechSynthesis?.cancel();
    if (holdRef.current) return go('feedback');
    go('listening');
    listen(100);
  }, [listen]);

  /** Stop recording now instead of waiting for the pause. */
  const finishTalking = useCallback(() => {
    if (stateRef.current === 'listening' && speechRef.current.isRecording) void speechRef.current.toggle();
  }, []);

  // While listening, end the turn once a sentence was spoken and a pause follows.
  useEffect(() => {
    if (state !== 'listening' || !speech.isRecording) return;
    const timer = setInterval(() => {
      if (endpointer.current.update(levelRef.current, Date.now()) === 'stop' && speechRef.current.isRecording) void speechRef.current.toggle();
    }, 120);
    return () => clearInterval(timer);
  }, [state, speech.isRecording]);

  // What was said arrives as text: send it at once.
  useEffect(() => {
    const text = speech.finalTranscript?.trim();
    if (!text || stateRef.current !== 'listening') return;
    deliver(text.slice(0, 1000));
  }, [speech.finalTranscript, deliver]);

  // A recording that gave no text: try again, unless the microphone itself cannot be opened.
  useEffect(() => {
    if (stateRef.current !== 'listening' || !speech.error || speech.isRecording || speech.isTranscribing) return;
    if (/Không mở được micro/.test(speech.error)) {
      end();
      setNotice(speech.error);
      return;
    }
    listen(900);
  }, [speech.error, speech.isRecording, speech.isTranscribing, listen, end]);

  // Leaving the page ends the call.
  useEffect(() => () => {
    callId.current++;
    if (listenTimer.current) clearTimeout(listenTimer.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  return { state, heard, notice, resume, start, end, interrupt, finishTalking, canCall: speech.supported };
}
