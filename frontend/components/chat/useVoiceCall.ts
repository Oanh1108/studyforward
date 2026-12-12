"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { createEndpointer, speechChunks } from '@/lib/voiceCall';

export type CallState = 'off' | 'listening' | 'review' | 'thinking' | 'speaking';

/** How long what the microphone heard stays on screen, to be fixed or redone, before it is sent on its own. */
export const REVIEW_MS = 3500;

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
 * A hands-free call with the tutor: it listens, sends what you said once you stop, speaks the answer, then listens again.
 * `reply` sends the text and gives back the tutor's English answer (or null when it failed).
 */
export function useVoiceCall(speech: SpeechLike, reply: (text: string) => Promise<string | null>) {
  const [state, setState] = useState<CallState>('off');
  const [heard, setHeard] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraftState] = useState('');
  const [held, setHeld] = useState(false);
  const draftRef = useRef('');
  const reviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deliverRef = useRef<() => void>(() => {});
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

  const clearReview = () => {
    if (reviewTimer.current) clearTimeout(reviewTimer.current);
    reviewTimer.current = null;
  };

  /** Send the checked sentence (or the one the person fixed) and speak the answer. */
  const deliver = useCallback((override?: string) => {
    if (stateRef.current !== 'review') return;
    clearReview();
    const text = (override ?? draftRef.current).trim();
    const id = callId.current;
    if (!text) {
      go('listening');
      listen(100);
      return;
    }
    setHeard(text);
    setNotice('');
    go('thinking');
    void replyRef.current(text).then((answer) => {
      if (id !== callId.current || stateRef.current === 'off') return;
      if (answer) speak(answer);
      else {
        setNotice('Chưa nhận được câu trả lời. Mình nghe lại nhé.');
        go('listening');
        listen(600);
      }
    });
  }, [speak, listen]);
  useEffect(() => { deliverRef.current = () => deliver(); });

  /** Throw away what was heard and say it again. */
  const retry = useCallback(() => {
    if (stateRef.current !== 'review') return;
    clearReview();
    callId.current++;
    setHeard('');
    draftRef.current = '';
    setDraftState('');
    go('listening');
    listen(100);
  }, [listen]);

  const setDraft = useCallback((value: string) => {
    draftRef.current = value;
    setDraftState(value);
  }, []);

  /** Stop the countdown: the person is reading or fixing the sentence and will send it themselves. */
  const holdReview = useCallback(() => {
    clearReview();
    setHeld(true);
  }, []);

  const end = useCallback(() => {
    callId.current++;
    clearReview();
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

  // What was said arrives as text: send it, then speak the answer.
  useEffect(() => {
    const text = speech.finalTranscript;
    if (!text || stateRef.current !== 'listening') return;
    // the machine may have misheard: show the sentence first, and send it on its own only if nobody touches it
    setHeard(text);
    setDraft(text);
    setHeld(false);
    setNotice('');
    go('review');
    clearReview();
    reviewTimer.current = setTimeout(() => deliverRef.current(), REVIEW_MS);
  }, [speech.finalTranscript, setDraft]);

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
    if (reviewTimer.current) clearTimeout(reviewTimer.current);
    if (listenTimer.current) clearTimeout(listenTimer.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  return { state, heard, notice, draft, setDraft, held, deliver, retry, holdReview, start, end, interrupt, finishTalking, canCall: speech.supported };
}
