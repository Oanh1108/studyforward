"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import {
  fetchPublicSiteTheme,
  readCachedSiteTheme,
  resolveActiveHoliday,
  tracksFor,
  type HolidayTheme2027,
  type MusicTrack,
  type SiteThemeConfig,
} from '@/lib/holidayThemes2027';
import { TetAtmosphere } from './TetDecor';

const MUSIC_KEY = 'dashboard:tet-music';
const VOLUME_KEY = 'dashboard:tet-music-volume';
const DEFAULT_VOLUME = 35;

interface YTPlayer {
  playVideo?: () => void;
  pauseVideo?: () => void;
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
  /** The track now chosen, or null when the active holiday has no playlist. */
  track: MusicTrack | null;
  hasMusic: boolean;
  siteTheme: SiteThemeConfig;
  activeHoliday: HolidayTheme2027 | null;
  /** 0–100, remembered on this device. */
  volume: number;
  setVolume: (volume: number) => void;
  /** True where the music is allowed to play (signed in, a holiday with a playlist, not a quiet page). */
  active: boolean;
  toggle: () => void;
  nextTrack: () => void;
  addSuppression: () => () => void;
}

const TetMusicContext = createContext<TetMusicContextValue | null>(null);

export function TetMusicProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const [enabled, setEnabled] = useState(true);
  const [siteTheme, setSiteTheme] = useState<SiteThemeConfig>({
    mode: 'auto',
    musicEnabled: true,
    customGreeting: '',
  });
  const [mounted, setMounted] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [suppressions, setSuppressions] = useState(0);
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);
  const volumeRef = useRef(DEFAULT_VOLUME);

  const playerRef = useRef<YTPlayer | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    setTrackIndex(Math.floor(Math.random() * 1000));
    setSiteTheme(readCachedSiteTheme());
    try {
      if (window.localStorage.getItem(MUSIC_KEY) === 'off') setEnabled(false);
      const saved = Number(window.localStorage.getItem(VOLUME_KEY));
      if (window.localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(saved)) {
        const v = Math.min(100, Math.max(0, Math.round(saved)));
        volumeRef.current = v;
        setVolumeState(v);
      }
    } catch {
      /* ignore storage errors */
    }
    fetchPublicSiteTheme()
      .then((fresh) => setSiteTheme(fresh))
      .catch(() => {});

    const onThemeToggle = () => {
      setSiteTheme(readCachedSiteTheme());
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
    pathname.startsWith('/speaking') ||
    pathname.startsWith('/vocabulary/study') ||
    pathname.startsWith('/vocabulary/srs');

  const activeHoliday = mounted ? resolveActiveHoliday(siteTheme.mode, new Date()) : null;
  const playlist = activeHoliday ? tracksFor(activeHoliday.id, siteTheme) : [];
  const hasMusic = playlist.length > 0;
  const tetMusicEligible = Boolean(activeHoliday && hasMusic && siteTheme.musicEnabled);
  const playlistLength = playlist.length;
  const active = Boolean(isAuthenticated && tetMusicEligible && !isRouteMuted && suppressions === 0);
  const shouldPlay = active && enabled;

  const shouldPlayRef = useRef(shouldPlay);
  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
  }, [shouldPlay]);

  const nextTrack = useCallback(() => {
    setTrackIndex((prev) => {
      if (playlistLength <= 1) return 0;
      const from = prev % playlistLength;
      const others = Array.from({ length: playlistLength }, (_, i) => i).filter((i) => i !== from);
      return others[Math.floor(Math.random() * others.length)];
    });
  }, [playlistLength]);

  const setVolume = useCallback((next: number) => {
    const v = Math.min(100, Math.max(0, Math.round(next)));
    volumeRef.current = v;
    setVolumeState(v);
    playerRef.current?.setVolume?.(v);
    try {
      window.localStorage.setItem(VOLUME_KEY, String(v));
    } catch {
      /* ignore */
    }
  }, []);

  const addSuppression = useCallback(() => {
    setSuppressions((n) => n + 1);
    return () => setSuppressions((n) => Math.max(0, n - 1));
  }, []);

  const track: MusicTrack | null = hasMusic ? playlist[trackIndex % playlistLength] : null;
  const trackId = track?.id ?? null;

  // Visual holiday theme applies across all pages; YouTube Tết music mounts for signed-in users during Tết
  const mountAllowed = Boolean(isAuthenticated && tetMusicEligible);
  useEffect(() => {
    if (!mountAllowed || !trackId || !hostRef.current) return;
    let cancelled = false;
    const mount = document.createElement('div');
    hostRef.current.replaceChildren(mount);

    void loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        const p = new YT.Player(mount, {
          videoId: trackId,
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
              e.target.setVolume?.(volumeRef.current);
              if (shouldPlayRef.current) {
                e.target.playVideo?.();
              } else {
                e.target.pauseVideo?.();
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
  }, [mountAllowed, trackId, nextTrack]);

  // Pause immediately when entering dictation/speaking/shadowing or muted; resume when leaving
  useEffect(() => {
    const p = playerRef.current;
    if (p) {
      if (shouldPlay) {
        p.setVolume?.(volumeRef.current);
        p.playVideo?.();
      } else {
        p.pauseVideo?.();
      }
    }
    if (!shouldPlay) return;

    const unlock = () => {
      const player = playerRef.current;
      if (player && shouldPlayRef.current && player.getPlayerState?.() !== 1) {
        player.setVolume?.(volumeRef.current);
        player.playVideo?.();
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
          p.setVolume?.(volumeRef.current);
          p.playVideo?.();
        } else {
          p.pauseVideo?.();
        }
      }
      return next;
    });
  }, [active]);

  return React.createElement(
    TetMusicContext.Provider,
    { value: { enabled, playing, track, hasMusic, volume, setVolume, active, siteTheme, activeHoliday, toggle, nextTrack, addSuppression } },
    activeHoliday ? React.createElement(TetAtmosphere, { holiday: activeHoliday }) : null,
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
