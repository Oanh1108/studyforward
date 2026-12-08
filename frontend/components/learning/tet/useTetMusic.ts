"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { tetSeason } from '@/lib/tet';
import { TetAtmosphere } from './TetDecor';

const MUSIC_KEY = 'dashboard:tet-music';
const THEME_KEY = 'dashboard:tet-theme';

export const TET_TRACKS = [
  { id: 'fhpzeOe0TkI', title: 'Nhạc Tết Chill 2027 - Xuân Đinh Mùi' },
  { id: 'QMcQ3fdRwZk', title: 'Tết Ơi Tết À - Nhạc Xuân Chill' },
  { id: 'gOtfJ151ue4', title: 'Tết Đong Đầy - KHOA x Kay Tran' },
  { id: 'jCcJoH1tCII', title: 'Tuyển Tập Nhạc Xuân Chill Đinh Mùi' },
  { id: '6vvwNEDK1wo', title: 'Top 15 Bản Nhạc Xuân Chào Xuân Đinh Mùi' },
  { id: 'JJpicddSfc4', title: 'LK Nhạc Xuân 2027 Nghe Là Thấy Tết' },
  { id: '7QJG2dYNAwA', title: 'Nhạc Xuân 2027 Đón Tết Nguyên Đán' },
];

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume?: (volume: number) => void;
  getPlayerState?: () => number;
  destroy?: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { data: number; target: YTPlayer }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayer;
}

function loadYouTubeApi(): Promise<YTGlobal> {
  const win = window as unknown as { YT?: YTGlobal; onYouTubeIframeAPIReady?: () => void };
  if (win.YT?.Player) return Promise.resolve(win.YT);
  return new Promise((resolve, reject) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (win.YT?.Player) resolve(win.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = () => reject(new Error('YouTube API failed'));
      document.head.appendChild(tag);
    }
  });
}

interface TetMusicContextValue {
  enabled: boolean;
  playing: boolean;
  track: { id: string; title: string };
  toggle: () => void;
  nextTrack: () => void;
  addSuppression: () => () => void;
}

const TetMusicContext = createContext<TetMusicContextValue | null>(null);

export function TetMusicProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [themeOn, setThemeOn] = useState(true);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [suppressions, setSuppressions] = useState(0);

  const playerRef = useRef<YTPlayer | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTrackIndex(Math.floor(Math.random() * TET_TRACKS.length));
    try {
      if (window.localStorage.getItem(MUSIC_KEY) === 'off') setEnabled(false);
      if (window.localStorage.getItem(THEME_KEY) === 'off') setThemeOn(false);
    } catch {
      /* ignore storage errors */
    }
    const onThemeToggle = () => {
      try {
        setThemeOn(window.localStorage.getItem(THEME_KEY) !== 'off');
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('tet-theme-change', onThemeToggle);
    return () => window.removeEventListener('tet-theme-change', onThemeToggle);
  }, []);

  const isRouteMuted =
    !pathname ||
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/dictation') ||
    pathname.startsWith('/speaking');

  const active = Boolean(isAuthenticated && tetSeason(new Date()) && themeOn && !isRouteMuted && suppressions === 0);
  const shouldPlay = active && enabled;

  const shouldPlayRef = useRef(shouldPlay);
  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
  }, [shouldPlay]);

  const nextTrack = useCallback(() => {
    setTrackIndex((prev) => {
      if (TET_TRACKS.length <= 1) return 0;
      const others = TET_TRACKS.map((_, i) => i).filter((i) => i !== prev);
      return others[Math.floor(Math.random() * others.length)];
    });
  }, []);

  const addSuppression = useCallback(() => {
    setSuppressions((n) => n + 1);
    return () => setSuppressions((n) => Math.max(0, n - 1));
  }, []);

  const track = TET_TRACKS[trackIndex];

  // Petals, colours and music are for signed-in pages: the public pages keep their own, readable palette
  const mountAllowed = Boolean(isAuthenticated && tetSeason(new Date()) && themeOn);
  useEffect(() => {
    if (!mountAllowed || !hostRef.current) return;
    let cancelled = false;
    const mount = document.createElement('div');
    hostRef.current.replaceChildren(mount);

    void loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        const p = new YT.Player(mount, {
          videoId: track.id,
          playerVars: {
            autoplay: shouldPlayRef.current ? 1 : 0,
            controls: 0,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              playerRef.current = e.target;
              e.target.setVolume?.(35);
              if (shouldPlayRef.current) {
                e.target.playVideo();
              } else {
                e.target.pauseVideo();
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              setPlaying(e.data === 1);
              if (e.data === 0) nextTrack();
            },
            onError: () => {
              if (!cancelled) nextTrack();
            },
          },
        });
        playerRef.current = p;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      playerRef.current?.destroy?.();
      playerRef.current = null;
      setPlaying(false);
    };
  }, [mountAllowed, track.id, nextTrack]);

  // Pause immediately when entering dictation/speaking/shadowing or muted; resume when leaving
  useEffect(() => {
    const p = playerRef.current;
    if (p) {
      if (shouldPlay) {
        p.setVolume?.(35);
        p.playVideo();
      } else {
        p.pauseVideo();
      }
    }
    if (!shouldPlay) return;

    const unlock = () => {
      const player = playerRef.current;
      if (player && shouldPlayRef.current && player.getPlayerState?.() !== 1) {
        player.setVolume?.(35);
        player.playVideo();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [shouldPlay]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUSIC_KEY, next ? 'on' : 'off');
      } catch {
        /* ignore */
      }
      const p = playerRef.current;
      if (p) {
        if (next && active) {
          p.setVolume?.(35);
          p.playVideo();
        } else {
          p.pauseVideo();
        }
      }
      return next;
    });
  }, [active]);

  return React.createElement(
    TetMusicContext.Provider,
    { value: { enabled, playing, track, toggle, nextTrack, addSuppression } },
    mountAllowed ? React.createElement(TetAtmosphere, null) : null,
    children,
    mountAllowed
      ? React.createElement('div', {
          ref: hostRef,
          'aria-hidden': 'true',
          className: 'pointer-events-none fixed -bottom-10 -left-10 h-1 w-1 opacity-0',
        })
      : null,
  );
}

export function useTetMusicContext() {
  return useContext(TetMusicContext);
}

/** Suppresses background Tết music while a dictation/speaking/shadowing view is mounted. */
export function useSuppressTetMusic(suppress = true) {
  const ctx = useTetMusicContext();
  const add = ctx?.addSuppression;
  useEffect(() => {
    if (!suppress || !add) return;
    return add();
  }, [suppress, add]);
}
