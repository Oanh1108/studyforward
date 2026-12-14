"use client";

import { useEffect, useRef, useState } from 'react';
import { hear, newTurn } from '@/lib/communication/turn';
import { stopSpeech } from '../speechHelper';
import type { useSpeechCapture } from '../useSpeechCapture';

/** The microphone stays shut a moment after the AI's voice, so its last sound is not recorded. */
const BEFORE_LISTENING_MS = 350;
/** Turns in a row that could not be made out before the conversation waits for a tap. */
const MAX_MISSES = 2;

interface Options {
  speech: ReturnType<typeof useSpeechCapture>;
  /** The AI is working on its answer. */
  thinking: boolean;
  /** The AI's voice is playing. */
  speaking: boolean;
  /** Something needs the learner first, such as a message that was not answered. */
  blocked: boolean;
  onSay: (text: string) => void;
  /** The browser fell silent without saying it had finished reading. */
  onVoiceLost: () => void;
}

/**
 * A hands-free conversation: the microphone opens when the AI has finished talking, a pause sends what was said,
 * and it stays shut while the AI answers.
 */
export function useVoiceConversation({ speech, thinking, speaking, blocked, onSay, onVoiceLost }: Options) {
  const [on, setOn] = useState(false);
  // waiting for a tap: nothing was said, or it could not be heard
  const [paused, setPaused] = useState(false);
  const misses = useRef(0);
  // the recording was ended because the learner had spoken
  const spoken = useRef(false);
  const level = useRef(0);
  const callbacks = useRef({ onSay, onVoiceLost });
  useEffect(() => {
    level.current = speech.level;
    callbacks.current = { onSay, onVoiceLost };
  });

  const { isRecording, isTranscribing, finalTranscript, error, start, stop, cancel } = speech;
  const aiTurn = thinking || speaking;

  const send = () => {
    spoken.current = true;
    void stop();
  };

  // the learner's turn
  useEffect(() => {
    if (!on || paused || aiTurn || blocked || isRecording || isTranscribing) return;
    const timer = setTimeout(() => {
      spoken.current = false;
      void start();
    }, BEFORE_LISTENING_MS);
    return () => clearTimeout(timer);
  }, [on, paused, aiTurn, blocked, isRecording, isTranscribing, start]);

  // the AI took the turn back, by a suggestion, a typed message or a replay
  useEffect(() => {
    if (on && aiTurn && (isRecording || isTranscribing)) cancel();
  }, [on, aiTurn, isRecording, isTranscribing, cancel]);

  useEffect(() => {
    if (!on || !isRecording) return;
    let turn = newTurn(Date.now());
    const timer = setInterval(() => {
      const next = hear(turn, level.current, Date.now());
      turn = next.turn;
      if (next.state === 'listening') return;
      clearInterval(timer);
      if (next.state === 'done') send();
      else {
        cancel();
        setPaused(true);
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, isRecording]);

  useEffect(() => {
    if (!on || !finalTranscript) return;
    misses.current = 0;
    callbacks.current.onSay(finalTranscript);
    // only what arrives while talking: turning the mode on must not send an earlier recording again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalTranscript]);

  // noise sent as speech is listened for again; a microphone that will not open is not
  useEffect(() => {
    if (!on || !error) return;
    if (spoken.current && misses.current < MAX_MISSES) misses.current++;
    else setPaused(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  // Chrome sometimes never reports the end of a reading, which would leave the microphone shut for good
  useEffect(() => {
    if (!on || !speaking || !('speechSynthesis' in window)) return;
    let quiet = 0;
    const timer = setInterval(() => {
      quiet = window.speechSynthesis.speaking || window.speechSynthesis.pending ? 0 : quiet + 1;
      if (quiet >= 3) callbacks.current.onVoiceLost();
    }, 500);
    return () => clearInterval(timer);
  }, [on, speaking]);

  // nobody talks to a tab they cannot see
  useEffect(() => {
    if (!on) return;
    const hidden = () => {
      if (!document.hidden) return;
      cancel();
      setPaused(true);
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, [on, cancel]);

  const resume = () => {
    misses.current = 0;
    setPaused(false);
  };

  return {
    on,
    paused,
    begin: () => {
      stopSpeech();
      cancel();
      resume();
      setOn(true);
    },
    end: () => {
      setOn(false);
      cancel();
      stopSpeech();
    },
    /** The big button: send what has been said, cut the AI short, or carry on after a pause. */
    tap: () => {
      if (isRecording) send();
      else if (speaking) {
        stopSpeech();
        onVoiceLost();
        resume();
      } else resume();
    },
  };
}
