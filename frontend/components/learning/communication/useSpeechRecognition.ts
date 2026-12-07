"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { errorMessage } from '@/lib/errors';

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export function useSpeechRecognition(lang = 'en-US') {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const w = window as WindowWithSpeechRecognition;
      const SpeechRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;
      setSupported(!!SpeechRecognition);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onResultCallback?: (text: string) => void) => {
      setError(null);
      if (typeof window === 'undefined') return;

      const w = window as WindowWithSpeechRecognition;
      const SpeechRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setError('Trình duyệt chưa hỗ trợ nhận diện giọng nói trực tiếp.');
        return;
      }

      try {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.abort();
          } catch {}
        }

        const recognition = new SpeechRecognition();
        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
          setTranscript('');
        };

        recognition.onresult = (event: SpeechRecognitionResultEventLike) => {
          let current = '';
          for (let i = 0; i < event.results.length; i++) {
            current += event.results[i][0].transcript;
          }
          setTranscript(current);
          if (onResultCallback) {
            onResultCallback(current);
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          setIsListening(false);
          if (event.error === 'not-allowed') {
            setError('Vui lòng cấp quyền micro để luyện nói tiếng Anh.');
          } else if (event.error !== 'no-speech') {
            setError(`Lỗi nhận diện âm thanh: ${event.error}`);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        setIsListening(false);
        setError(errorMessage(err, 'Không thể mở microphone.'));
      }
    },
    [lang]
  );

  return {
    isListening,
    transcript,
    error,
    supported,
    startListening,
    stopListening,
  };
}

