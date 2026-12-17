"use client";

/** Behaviour shared by the TOEIC and YouTube practice screens: keys, playback speed, translation. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { translateToVietnamese } from '@/lib/dictation/translate';

export const SPEEDS = [0.75, 1, 1.25];
const SPEED_KEY = 'dictation:speed';

/** The chosen playback speed, remembered in this browser. */
export function usePlaybackSpeed() {
  const [speed, setSpeedState] = useState(1);
  useEffect(() => {
    const saved = Number(window.localStorage.getItem(SPEED_KEY));
    if (SPEEDS.includes(saved)) setSpeedState(saved);
  }, []);
  const setSpeed = useCallback((value: number) => {
    setSpeedState(value);
    try {
      window.localStorage.setItem(SPEED_KEY, String(value));
    } catch {
      /* not remembered, still applied */
    }
  }, []);
  return [speed, setSpeed] as const;
}

/**
 * Enter checks or moves on, and tapping Ctrl on its own replays (Ctrl used in a shortcut such as Ctrl + C does not).
 * Listens on the window so it still works after the answer box loses focus, but leaves buttons to their own Enter.
 */
export function usePracticeKeys({
  enabled,
  onEnter,
  onReplay,
  onHint,
  onPrev,
  onNext,
}: {
  enabled: boolean;
  onEnter: () => void;
  onReplay: () => void;
  onHint?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const ctrlAlone = useRef(false);
  const handlers = useRef({ onEnter, onReplay, onHint, onPrev, onNext });
  useEffect(() => {
    handlers.current = { onEnter, onReplay, onHint, onPrev, onNext };
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control') {
        if (!e.repeat) ctrlAlone.current = true;
        return;
      }
      ctrlAlone.current = false;
      const target = e.target as HTMLElement | null;
      const inField = target?.tagName === 'TEXTAREA' || target === document.body;

      // Tab hoặc Ctrl + Space: Phát / Nghe lại câu hiện tại
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        handlers.current.onReplay();
        return;
      }
      if (e.code === 'Space' && e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        handlers.current.onReplay();
        return;
      }

      // Ctrl + H: Mở gợi ý 1 từ tiếp theo
      if ((e.key === 'h' || e.key === 'H') && e.ctrlKey && !e.altKey && !e.metaKey && handlers.current.onHint) {
        e.preventDefault();
        handlers.current.onHint();
        return;
      }

      // Alt + ArrowLeft / ArrowRight: Chuyển lùi/tiến giữa các đoạn
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === 'ArrowLeft' && handlers.current.onPrev) {
          e.preventDefault();
          handlers.current.onPrev();
          return;
        }
        if (e.key === 'ArrowRight' && handlers.current.onNext) {
          e.preventDefault();
          handlers.current.onNext();
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && inField) {
        e.preventDefault();
        handlers.current.onEnter();
        return;
      }
      const inEditable =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);
      if (!inEditable && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.key === 'ArrowLeft' && handlers.current.onPrev) {
          e.preventDefault();
          handlers.current.onPrev();
        } else if (e.key === 'ArrowRight' && handlers.current.onNext) {
          e.preventDefault();
          handlers.current.onNext();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== 'Control') return;
      if (ctrlAlone.current) handlers.current.onReplay();
      ctrlAlone.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);
}

/** Vietnamese meaning of the sentence once it has been checked: undefined while loading, null when it failed. */
export function useTranslation(id: string | undefined, text: string | undefined, wanted: boolean) {
  const [translations, setTranslations] = useState<Record<string, string | null>>({});
  const [retryTick, setRetryTick] = useState(0);
  const key = id === undefined ? undefined : `${id}|${text}`;

  useEffect(() => {
    if (!wanted || !key || !text) return;
    let cancelled = false;
    translateToVietnamese(text).then(
      (out) => !cancelled && setTranslations((prev) => ({ ...prev, [key]: out })),
      () => !cancelled && setTranslations((prev) => ({ ...prev, [key]: null })),
    );
    return () => {
      cancelled = true;
    };
  }, [wanted, key, text, retryTick]);

  const retry = () => {
    if (!key) return;
    setTranslations((prev) => {
      const rest = { ...prev };
      delete rest[key];
      return rest;
    });
    setRetryTick((t) => t + 1);
  };

  return { translation: key ? translations[key] : undefined, retry };
}
