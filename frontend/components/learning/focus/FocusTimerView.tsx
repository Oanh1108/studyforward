"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Plane,
  ArrowLeftRight,
  Clock,
  MapPin,
  Pause,
  Play,
  AlertTriangle,
  CheckCircle2,
  Volume2,
  VolumeX,
  Compass,
  Gauge,
  Sparkles,
  Ticket,
  ChevronDown,
  Check,
  History,
  X,
  Lightbulb,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { focusApi, FocusSession, type CabinPassenger } from '@/lib/focusApi';
import { ActiveTab } from '../types';
import { ChillMusicControl } from './ChillMusicControl';
import { SeatMapPicker, seatCodeOf } from './SeatMapPicker';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';
import { endSecondsFor, videosFor } from '@/lib/focus/sceneVideos';

const STORAGE_KEY = 'sf_focus_session';

interface FocusState {
  departure: string;
  destination: string;
  targetMinutes: number;
  startTime: number;
  pauseTime: number | null;
  totalPausedMs: number;
  status: 'running' | 'paused';
  flightCode?: string;
  seat?: string;
  topic?: string;
}

interface AirportPreset {
  city: string;
  code: string;
  country: string;
  lat: number;
  lng: number;
}

const AIRPORTS: AirportPreset[] = [
  { city: 'Hà Nội', code: 'HAN', country: 'Việt Nam', lat: 21.2212, lng: 105.8072 },
  { city: 'TP. Hồ Chí Minh', code: 'SGN', country: 'Việt Nam', lat: 10.8188, lng: 106.6519 },
  { city: 'Đà Nẵng', code: 'DAD', country: 'Việt Nam', lat: 16.0439, lng: 108.1994 },
  { city: 'Phú Quốc', code: 'PQC', country: 'Việt Nam', lat: 10.1698, lng: 103.9931 },
  { city: 'Tokyo', code: 'NRT', country: 'Nhật Bản', lat: 35.772, lng: 140.3929 },
  { city: 'Osaka', code: 'KIX', country: 'Nhật Bản', lat: 34.4347, lng: 135.244 },
  { city: 'Seoul', code: 'ICN', country: 'Hàn Quốc', lat: 37.4602, lng: 126.4407 },
  { city: 'Singapore', code: 'SIN', country: 'Singapore', lat: 1.3644, lng: 103.9915 },
  { city: 'Bangkok', code: 'BKK', country: 'Thái Lan', lat: 13.69, lng: 100.7501 },
  { city: 'London', code: 'LHR', country: 'Anh', lat: 51.47, lng: -0.4543 },
  { city: 'Paris', code: 'CDG', country: 'Pháp', lat: 49.0097, lng: 2.5479 },
  { city: 'New York', code: 'JFK', country: 'Mỹ', lat: 40.6413, lng: -73.7781 },
  { city: 'Los Angeles', code: 'LAX', country: 'Mỹ', lat: 33.9416, lng: -118.4085 },
  { city: 'Sydney', code: 'SYD', country: 'Úc', lat: -33.9399, lng: 151.1753 },
];

const QUICK_ROUTES = [
  { from: 'Hà Nội', to: 'Tokyo', minutes: 45 },
  { from: 'TP. Hồ Chí Minh', to: 'Seoul', minutes: 25 },
  { from: 'Hà Nội', to: 'London', minutes: 90 },
  { from: 'TP. Hồ Chí Minh', to: 'New York', minutes: 120 },
];

const DURATION_PRESETS = [15, 25, 45, 60, 90, 120];
const SEATS = ['01A • Thương gia', '12A • Cửa sổ', '14C • Lối đi', '18F • Cửa sổ'];

function findAirport(cityOrCode: string): AirportPreset | undefined {
  const normalized = cityOrCode.trim().toLowerCase();
  if (!normalized) return undefined;
  return AIRPORTS.find(
    (a) =>
      a.city.toLowerCase() === normalized ||
      a.code.toLowerCase() === normalized,
  );
}

function getAirportCode(cityName: string): string {
  const normalized = cityName.trim().toLowerCase();
  if (!normalized) return '---';
  const match = findAirport(cityName);
  if (match) return match.code;
  if (normalized.includes('việt nam') || normalized.includes('viet nam')) return 'VNM';
  if (normalized.includes('new york')) return 'JFK';
  if (normalized.includes('hà nội') || normalized.includes('ha noi')) return 'HAN';
  if (normalized.includes('hồ chí minh') || normalized.includes('sài gòn')) return 'SGN';

  const letters = cityName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase();
  return (letters.slice(0, 3) || 'SFW').padEnd(3, 'X');
}

/** Great-circle Haversine distance in km between two known airports, with duration fallback */
function computeRouteDistanceKm(from: string, to: string, durationMinutes: number): number {
  const a = findAirport(from);
  const b = findAirport(to);
  if (a && b) {
    if (a.code === b.code) return 0;
    const R = 6371;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return Math.round(R * c);
  }
  return Math.round(durationMinutes * 14.5);
}

function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function generateFlightCode(): string {
  const num = Math.floor(100 + Math.random() * 899);
  return `SF-${num}`;
}

function readSavedSession(): FocusState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as FocusState) : null;
  } catch {
    return null;
  }
}

/** Quadratic Bezier point & tangent angle along flight arc from (32,115) -> (250,20) -> (468,115) */
function getArcPosition(progressPct: number) {
  const t = Math.max(0, Math.min(1, progressPct / 100));
  const p0 = { x: 32, y: 115 };
  const p1 = { x: 250, y: 20 };
  const p2 = { x: 468, y: 115 };

  const oneMinusT = 1 - t;
  const x = oneMinusT * oneMinusT * p0.x + 2 * oneMinusT * t * p1.x + t * t * p2.x;
  const y = oneMinusT * oneMinusT * p0.y + 2 * oneMinusT * t * p1.y + t * t * p2.y;

  const dx = 2 * oneMinusT * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * oneMinusT * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  return { x, y, angleDeg };
}

/** Single-input combobox for selecting a preset airport or typing a custom city */
function AirportSelector({
  label,
  value,
  code,
  accentClass,
  pinClass,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  code: string;
  accentClass: string;
  pinClass: string;
  placeholder: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setIsFiltering(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    if (!isFiltering) return AIRPORTS;
    const q = value.trim().toLowerCase();
    if (!q) return AIRPORTS;
    return AIRPORTS.filter(
      (a) =>
        a.city.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q),
    );
  }, [value, isFiltering]);

  return (
    <div ref={containerRef} className="relative">
      <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl px-4 py-3 focus-within:border-indigo-500 transition-colors">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
            <MapPin className={`w-3 h-3 ${pinClass}`} />
            {label}
          </span>
          <span className={`text-xl font-black tracking-widest ${accentClass}`}>{code}</span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={value}
            onFocus={() => {
              setIsFiltering(false);
              setOpen(true);
            }}
            onChange={(e) => {
              onChange(e.target.value);
              setIsFiltering(true);
              setOpen(true);
            }}
            className="w-full bg-transparent outline-none font-bold text-base md:text-lg text-[var(--text-primary)]"
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={() => {
              setIsFiltering(false);
              setOpen((prev) => !prev);
            }}
            aria-label={`Chọn ${label}`}
            className="p-1 rounded-lg hover:bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors cursor-pointer shrink-0"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl overflow-hidden">
          <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border)]">
            {filtered.map((airport) => {
              const isSelected = airport.city.toLowerCase() === value.trim().toLowerCase();
              return (
                <button
                  key={airport.code}
                  type="button"
                  onClick={() => {
                    onChange(airport.city);
                    setIsFiltering(false);
                    setOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left hover:bg-indigo-500/10 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-indigo-500/5' : ''
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">{airport.city}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{airport.country}</div>
                  </div>
                  <span className="text-xs font-black px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border)] text-indigo-600 dark:text-indigo-400 tracking-wider">
                    {airport.code}
                  </span>
                </button>
              );
            })}
            {value.trim() && !findAirport(value) && (
              <button
                type="button"
                onClick={() => {
                  setIsFiltering(false);
                  setOpen(false);
                }}
                className="w-full px-4 py-2.5 text-left text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
              >
                Dùng điểm tùy chỉnh: &ldquo;{value.trim()}&rdquo;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Custom seat selector dropdown matching the app's design tokens */
function SeatSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full bg-[var(--bg-card)] border rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-primary)] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open ? 'border-indigo-500' : 'border-[var(--border)] hover:border-indigo-400'
        }`}
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 bottom-full mb-1.5 z-30 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl overflow-hidden divide-y divide-[var(--border)]">
          {SEATS.map((sOpt) => {
            const [seatNum, seatType] = sOpt.split('•').map((s) => s.trim());
            const isSelected = sOpt === value;
            return (
              <button
                key={sOpt}
                type="button"
                onClick={() => {
                  onChange(sOpt);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    : 'hover:bg-indigo-500/10 text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-black px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border)] text-indigo-600 dark:text-indigo-400 shrink-0">
                    {seatNum}
                  </span>
                  <span className="text-xs font-semibold truncate">{seatType}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FocusTimerView({ onBack }: { onNavigate?: (tab: ActiveTab) => void; onBack?: () => void }) {
  const initialSaved = useMemo(() => readSavedSession(), []);

  // Setup & active session fields (initialized lazily from localStorage)
  const [departure, setDeparture] = useState(() => initialSaved?.departure ?? 'TP. Hồ Chí Minh');
  const [destination, setDestination] = useState(() => initialSaved?.destination ?? 'New York');
  const [duration, setDuration] = useState(() => initialSaved?.targetMinutes ?? 25);
  const [seat, setSeat] = useState(() => initialSaved?.seat ?? SEATS[1]);
  const [flightCode, setFlightCode] = useState(() => initialSaved?.flightCode ?? 'SF-204');
  const [topic, setTopic] = useState(() => initialSaved?.topic ?? '');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [leftView, setLeftView] = useState<'scene' | 'radar' | 'cabin'>('scene');
  const [readingLamp, setReadingLamp] = useState(true);
  const [immersive, setImmersive] = useState(false);

  useEffect(() => {
    if (!immersive) return;
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => {
      delete document.documentElement.dataset.hideFloatingChat;
    };
  }, [immersive]);
  const [passengers, setPassengers] = useState<CabinPassenger[]>([]);
  const [seatWarning, setSeatWarning] = useState<string | null>(null);
  const cabinVideoRef = useRef<HTMLVideoElement | null>(null);
  const [ytSceneIdx, setYtSceneIdx] = useState(0);
  // only videos at least as long as the flight, and the player stops exactly when the flight does
  const flightVideos = videosFor('flight', duration);
  const flightVideo = flightVideos[Math.min(ytSceneIdx, flightVideos.length - 1)];
  const [ytMuted, setYtMuted] = useState(true);
  const [ytFailed, setYtFailed] = useState(false);
  const ytPlayerRef = useRef<YouTubePlayerInstance | null>(null);

  useEffect(() => {
    if (!immersive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImmersive(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [immersive]);

  // Timer state
  const [isActive, setIsActive] = useState(() => Boolean(initialSaved));
  const [isPaused, setIsPaused] = useState(() => initialSaved?.status === 'paused');
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [progressMs, setProgressMs] = useState(() => {
    if (!initialSaved) return 0;
    const now =
      initialSaved.status === 'paused' && initialSaved.pauseTime
        ? initialSaved.pauseTime
        : Date.now();
    return Math.max(0, now - initialSaved.startTime - initialSaved.totalPausedMs);
  });

  const [history, setHistory] = useState<FocusSession[]>([]);
  const [showLogbook, setShowLogbook] = useState(false);
  const [showAbortModal, setShowAbortModal] = useState(false);

  // Sync cabin video & YouTube scene playback with flight pause / reduceMotion
  useEffect(() => {
    const vid = cabinVideoRef.current;
    if (vid) {
      if (isPaused || reduceMotion) vid.pause();
      else vid.play().catch(() => {});
    }
    const yt = ytPlayerRef.current;
    if (yt) {
      if (isPaused || reduceMotion) yt.pauseVideo();
      else yt.playVideo();
    }
  }, [isPaused, reduceMotion, leftView, isActive]);

  useEffect(() => {
    const yt = ytPlayerRef.current;
    if (!yt) return;
    if (ytMuted) yt.mute?.();
    else {
      yt.unMute?.();
      yt.setVolume?.(65);
    }
  }, [ytMuted]);

  // Poll live passengers in the cabin (and heartbeat while flying)
  useEffect(() => {
    let alive = true;
    const syncCabin = async () => {
      if (isActive) {
        const res = await focusApi.boardCabin({
          mode: 'flight',
          seat,
          flightCode,
          departure,
          destination,
          targetMinutes: duration,
          startedAt: readSavedSession()?.startTime ?? Date.now(),
          topic,
        });
        if (alive && res.passengers.length) setPassengers(res.passengers);
      } else {
        const list = await focusApi.getCabin('flight');
        if (alive) setPassengers(list);
      }
    };
    void syncCabin();
    const timer = setInterval(syncCabin, isActive ? 30_000 : 20_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [isActive, seat, flightCode, departure, destination, duration, topic]);
  const [completedBanner, setCompletedBanner] = useState<{
    departure: string;
    destination: string;
    minutes: number;
  } | null>(null);

  // Optional cabin white noise using Web Audio API
  const [cabinSound, setCabinSound] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const stopCabinAudio = useCallback(() => {
    try {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {}
    setCabinSound(false);
  }, []);

  const toggleCabinAudio = () => {
    if (cabinSound) {
      stopCabinAudio();
      return;
    }
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextCtor();
      const bufferSize = 2 * ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.2;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;

      const gain = ctx.createGain();
      gain.gain.value = 0.14;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      audioCtxRef.current = ctx;
      setCabinSound(true);
    } catch {
      setCabinSound(false);
    }
  };

  useEffect(() => {
    return () => {
      stopCabinAudio();
    };
  }, [stopCabinAudio]);

  const loadHistory = useCallback(async () => {
    try {
      const data = await focusApi.getHistory();
      setHistory(data);
    } catch {}
  }, []);

  const handleEndSession = useCallback(
    async (state: FocusState, status: 'completed' | 'aborted') => {
      setIsActive(false);
      setShowAbortModal(false);
      stopCabinAudio();
      localStorage.removeItem(STORAGE_KEY);
      void focusApi.leaveCabin();

      const now =
        status === 'completed'
          ? state.startTime + state.totalPausedMs + state.targetMinutes * 60000
          : Date.now();
      const actualElapsedMs = now - state.startTime - state.totalPausedMs;
      const actualMinutes = Math.max(0, Math.floor(actualElapsedMs / 60000));

      try {
        await focusApi.createSession({
          departure: state.departure,
          destination: state.destination,
          targetMinutes: state.targetMinutes,
          actualMinutes,
          status,
        });
        loadHistory();
      } catch {}

      if (status === 'completed') {
        setCompletedBanner({
          departure: state.departure,
          destination: state.destination,
          minutes: state.targetMinutes,
        });
      }
    },
    [loadHistory, stopCabinAudio],
  );

  const updateProgress = useCallback(
    (state: FocusState) => {
      const currentTs = Date.now();
      setNowTs(currentTs);
      const now = state.status === 'paused' && state.pauseTime ? state.pauseTime : currentTs;
      const elapsed = now - state.startTime - state.totalPausedMs;
      setProgressMs(Math.max(0, elapsed));

      if (elapsed >= state.targetMinutes * 60 * 1000 && state.status === 'running') {
        void handleEndSession(state, 'completed');
      }
    },
    [handleEndSession],
  );

  useEffect(() => {
    let active = true;
    focusApi
      .getHistory()
      .then((data) => {
        if (active) setHistory(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        const saved = readSavedSession();
        if (saved) {
          updateProgress(saved);
        }
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, isPaused, updateProgress]);

  const handleSwapAirports = () => {
    setDeparture(destination);
    setDestination(departure);
  };

  const isSameRoute =
    departure.trim().length > 0 &&
    departure.trim().toLowerCase() === destination.trim().toLowerCase();

  const handleStart = () => {
    if (isSameRoute) return;
    const code = generateFlightCode();
    setFlightCode(code);
    setCompletedBanner(null);

      const state: FocusState = {
      departure: departure.trim() || 'Hà Nội',
      destination: destination.trim() || 'Tokyo',
      targetMinutes: duration,
      startTime: Date.now(),
      pauseTime: null,
      totalPausedMs: 0,
      status: 'running',
      flightCode: code,
      seat,
      topic: topic.trim(),
    };
    setSeatWarning(null);
    void focusApi
      .boardCabin({
        mode: 'flight',
        seat,
        flightCode: code,
        departure: state.departure,
        destination: state.destination,
        targetMinutes: duration,
        startedAt: state.startTime,
        topic: state.topic,
      })
      .then((res) => {
        if (res.passengers.length) setPassengers(res.passengers);
        if (!res.ok && res.takenBy) {
          setSeatWarning(`Ghế ${seatCodeOf(seat)} vừa có ${res.takenBy} chọn trước; bạn vẫn có thể đổi ghế trong khoang.`);
        }
      });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setNowTs(state.startTime);
    setIsActive(true);
    setIsPaused(false);
    setProgressMs(0);
  };

  const handlePause = () => {
    const state = readSavedSession();
    if (!state) return;
    state.status = 'paused';
    state.pauseTime = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setIsPaused(true);
  };

  const handleResume = () => {
    const state = readSavedSession();
    if (!state) return;
    if (state.pauseTime) {
      state.totalPausedMs += Date.now() - state.pauseTime;
      state.pauseTime = null;
    }
    state.status = 'running';
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setIsPaused(false);
  };

  const confirmEmergencyLanding = () => {
    const state = readSavedSession();
    if (state) {
      void handleEndSession(state, 'aborted');
    } else {
      setShowAbortModal(false);
      setIsActive(false);
    }
  };

  useEffect(() => {
    if (!showLogbook && !showAbortModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAbortModal) setShowAbortModal(false);
        else if (showLogbook) setShowLogbook(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLogbook, showAbortModal]);

  const logbookStats = useMemo(() => {
    const total = history.length;
    const completed = history.filter((h) => h.status === 'completed').length;
    const totalMinutes = history.reduce((sum, h) => sum + (h.actualMinutes || 0), 0);
    return { total, completed, totalMinutes };
  }, [history]);

  // Derived flight metrics
  const depCode = useMemo(() => getAirportCode(departure), [departure]);
  const dstCode = useMemo(() => getAirportCode(destination), [destination]);

  const targetMs = duration * 60 * 1000;
  const pct = Math.min(100, (progressMs / targetMs) * 100);
  const remainingMs = Math.max(0, targetMs - progressMs);
  const m = Math.floor(remainingMs / 60000);
  const s = Math.floor((remainingMs % 60000) / 1000);

  const routeDistanceKm = useMemo(
    () => computeRouteDistanceKm(departure, destination, duration),
    [departure, destination, duration],
  );
  const remainingDistanceKm = Math.max(0, Math.round(routeDistanceKm * (1 - pct / 100)));

  const altitudeFt = useMemo(() => {
    if (pct < 12) return Math.round((pct / 12) * 35000);
    if (pct > 88) return Math.round(((100 - pct) / 12) * 35000);
    return 35000;
  }, [pct]);

  const outsideTempC = useMemo(() => {
    // Realistic lapse rate: ~28°C at sea level down to -54°C at 35,000 ft
    return Math.round(28 - (altitudeFt / 35000) * 82);
  }, [altitudeFt]);

  const seatbeltOn = pct < 12 || pct > 88 || isPaused;

  const flightPhaseLabel = useMemo(() => {
    if (isPaused) return 'ĐANG TẠM GIỮ ĐỘ CAO';
    if (pct < 10) return 'ĐANG LẤY ĐỘ CAO';
    if (pct > 90) return 'CHUẨN BỊ HẠ CÁNH';
    return 'BAY ỔN ĐỊNH';
  }, [isPaused, pct]);

  const etaTs = isActive ? nowTs + remainingMs : nowTs + duration * 60000;
  const arcPos = getArcPosition(pct);

  return (
    <div className="w-full space-y-3 animate-fade-up pb-6">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-2.5">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
            Chuyến bay Tập trung
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            Đặt vé cho phiên học không gián đoạn — cất cánh và chỉ hạ cánh khi hoàn thành.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
            >
              ← Sân chơi
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLogbook(true)}
            className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-indigo-500" />
            Nhật ký bay
            {history.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 text-[10px] font-black tabular-nums">
                {history.length}
              </span>
            )}
          </button>

          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--text-secondary)] bg-[var(--bg-card)] border border-[var(--border)] px-3 py-1.5 rounded-xl">
            <input
              type="checkbox"
              checked={reduceMotion}
              onChange={(e) => setReduceMotion(e.target.checked)}
              className="rounded accent-indigo-600"
            />
            Giảm chuyển động (Tiết kiệm pin)
          </label>
        </div>
      </div>

      {/* Arrival Success Banner */}
      {completedBanner && !isActive && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-[var(--text-primary)]">
                Hạ cánh an toàn tại {completedBanner.destination}!
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Bạn đã hoàn thành chuyến bay {completedBanner.departure} → {completedBanner.destination} ({completedBanner.minutes} phút tập trung).
              </div>
            </div>
          </div>
          <button
            onClick={() => setCompletedBanner(null)}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {!isActive ? (
        /* ================= BOARDING PASS SETUP (FITS ABOVE THE FOLD) ================= */
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl shadow-lg">
          {/* Airline Top Strip */}
          <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 text-white px-6 py-3 rounded-t-3xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Ticket className="w-4 h-4 text-indigo-200" />
              <span className="font-black tracking-wider text-xs sm:text-sm uppercase">
                Boarding Pass • Thẻ Lên Máy Bay
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold text-indigo-100">
              <span>CHUYẾN: {flightCode}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm">
                CỔNG G07
              </span>
            </div>
          </div>

          <div className="p-5 md:p-6 space-y-5">
            {/* Quick Route Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mr-1">
                Tuyến phổ biến:
              </span>
              {QUICK_ROUTES.map((route) => (
                <button
                  key={`${route.from}-${route.to}`}
                  type="button"
                  onClick={() => {
                    setDeparture(route.from);
                    setDestination(route.to);
                    setDuration(route.minutes);
                  }}
                  className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--bg-subtle)] hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 border border-[var(--border)] transition-colors cursor-pointer"
                >
                  {getAirportCode(route.from)} → {getAirportCode(route.to)} ({route.minutes}p)
                </button>
              ))}
            </div>

            {/* Airport Route Selector */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3.5">
              <AirportSelector
                label="Khởi hành (From)"
                value={departure}
                code={depCode}
                accentClass="text-indigo-600 dark:text-indigo-400"
                pinClass="text-indigo-500"
                placeholder="Chọn hoặc nhập điểm đi"
                onChange={setDeparture}
              />

              <div className="flex md:flex-col items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={handleSwapAirports}
                  title="Đổi điểm đi / điểm đến"
                  className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] hover:bg-indigo-500/15 border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-indigo-600 transition-all active:scale-90 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                  ~{routeDistanceKm.toLocaleString('en-US')} km
                </span>
              </div>

              <AirportSelector
                label="Điểm đến (To)"
                value={destination}
                code={dstCode}
                accentClass="text-emerald-600 dark:text-emerald-400"
                pinClass="text-emerald-500"
                placeholder="Chọn hoặc nhập điểm đến"
                onChange={setDestination}
              />
            </div>

            {isSameRoute && (
              <p className="text-xs font-semibold text-rose-500 -mt-2">
                Điểm đi và điểm đến đang trùng nhau — hãy chọn 2 địa điểm khác nhau.
              </p>
            )}

            {/* Perforated Ticket Divider */}
            <div className="relative flex items-center">
              <div className="w-5 h-5 rounded-full bg-[var(--bg-base)] border border-[var(--border)] -ml-7.5 md:-ml-8.5 shrink-0" />
              <div className="w-full border-t-2 border-dashed border-[var(--border)]" />
              <div className="w-5 h-5 rounded-full bg-[var(--bg-base)] border border-[var(--border)] -mr-7.5 md:-mr-8.5 shrink-0" />
            </div>

            {/* Duration & Ticket Metadata */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
              {/* Duration Slider + Presets */}
              <div className="lg:col-span-2 space-y-2.5">
                <div className="flex justify-between items-end">
                  <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    Thời gian bay dự kiến
                  </label>
                  <div className="text-right">
                    <span className="text-2xl md:text-3xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {duration}
                    </span>
                    <span className="text-xs font-bold text-[var(--text-secondary)] ml-1">phút</span>
                  </div>
                </div>

                <input
                  type="range"
                  min="5"
                  max="180"
                  step="5"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full h-2 bg-indigo-100 dark:bg-indigo-900/50 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />

                <div className="flex flex-wrap gap-2">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDuration(preset)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        duration === preset
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border)]'
                      }`}
                    >
                      {preset} phút
                    </button>
                  ))}
                </div>
              </div>

              {/* Ticket Stub: ETA + Seat + Barcode */}
              <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex justify-between text-xs">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Cất cánh</div>
                    <div className="text-base font-black text-[var(--text-primary)] tabular-nums">
                      {formatClock(nowTs)}
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Hạng</div>
                    <div className="text-xs font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                      FOCUS
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase">Hạ cánh (ETA)</div>
                    <div className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatClock(etaTs)}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1">
                      Ghế ngồi
                    </label>
                    <SeatSelector value={seat} onChange={setSeat} />
                  </div>

                  {/* Decorative Ticket Barcode */}
                  <div className="pt-4 shrink-0 opacity-60" aria-hidden="true">
                    <svg width="58" height="26" viewBox="0 0 58 26" className="text-[var(--text-primary)]">
                      <rect x="0" y="0" width="2" height="26" fill="currentColor" />
                      <rect x="4" y="0" width="1" height="26" fill="currentColor" />
                      <rect x="7" y="0" width="3" height="26" fill="currentColor" />
                      <rect x="12" y="0" width="1" height="26" fill="currentColor" />
                      <rect x="15" y="0" width="2" height="26" fill="currentColor" />
                      <rect x="19" y="0" width="4" height="26" fill="currentColor" />
                      <rect x="25" y="0" width="1" height="26" fill="currentColor" />
                      <rect x="28" y="0" width="2" height="26" fill="currentColor" />
                      <rect x="32" y="0" width="3" height="26" fill="currentColor" />
                      <rect x="37" y="0" width="1" height="26" fill="currentColor" />
                      <rect x="40" y="0" width="2" height="26" fill="currentColor" />
                      <rect x="44" y="0" width="1" height="26" fill="currentColor" />
                      <rect x="47" y="0" width="3" height="26" fill="currentColor" />
                      <rect x="52" y="0" width="2" height="26" fill="currentColor" />
                      <rect x="56" y="0" width="2" height="26" fill="currentColor" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Seat Map Picker + Study Topic */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Chọn ghế ngồi theo vé máy bay</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Nhấn vào ghế trống để chọn chỗ ngồi trước khi lên máy bay.
                  </p>
                </div>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={80}
                  placeholder="Bạn học gì trên chuyến bay? (không bắt buộc)"
                  aria-label="Chủ đề học trên chuyến bay"
                  className="w-full sm:w-72 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <SeatMapPicker
                mode="pick"
                selectedSeat={seat}
                passengers={passengers}
                onSelect={setSeat}
              />
            </div>

            {/* Boarding CTA */}
            <div className="flex justify-center pt-1">
              <button
                onClick={handleStart}
                disabled={isSameRoute}
                className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-sm md:text-base rounded-2xl shadow-lg shadow-indigo-500/25 transition-all active:scale-[0.98] inline-flex justify-center items-center gap-2.5 cursor-pointer"
              >
                <Plane className="w-4 h-4 md:w-5 md:h-5" />
                XÁC NHẬN LÊN MÁY BAY & CẤT CÁNH
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ================= IN-FLIGHT ENTERTAINMENT / COCKPIT SCREEN ================= */
        <div
          className={
            immersive
              ? 'fixed inset-0 z-[60] flex flex-col justify-center overflow-y-auto bg-[#040814] p-4 md:p-8'
              : 'bg-gradient-to-b from-[#070d1f] via-[#0b1530] to-[#081024] text-white border border-slate-700/60 rounded-3xl shadow-2xl overflow-hidden'
          }
        >
          {/* Top Aircraft Status Strip (IFE Header) */}
          <div className="px-5 py-3 bg-slate-900/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-black tracking-wider text-white">
                <Plane className="w-4 h-4 text-sky-400" />
                {flightCode}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs font-bold text-slate-300">
                {depCode} → {dstCode}
              </span>
              <span className="text-slate-600 hidden sm:inline">•</span>
              <span className="text-xs font-semibold text-slate-400 hidden sm:inline">
                Ghế {seat.split('•')[0].trim()}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                  isPaused
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isPaused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                  }`}
                />
                {flightPhaseLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  seatbeltOn
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                Dây an toàn: {seatbeltOn ? 'BẬT' : 'TẮT'}
              </span>
              <button
                type="button"
                onClick={toggleCabinAudio}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  cabinSound
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {cabinSound ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                Âm thanh cabin
              </button>
              <ChillMusicControl variant="flight" />
              <button
                type="button"
                onClick={() => setReadingLamp((v) => !v)}
                aria-pressed={readingLamp}
                title={readingLamp ? 'Tắt đèn đọc sách' : 'Bật đèn đọc sách'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  readingLamp
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setImmersive((v) => !v)}
                aria-pressed={immersive}
                title={immersive ? 'Thu nhỏ (Esc)' : 'Toàn màn hình tập trung'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
              >
                {immersive ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Main 2-Column IFE Display */}
          <div className="p-4 md:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left: Animated Window Scene or Live Radar (7 cols) */}
            <div className="lg:col-span-7 h-full flex flex-col justify-between bg-[#060c1c] border border-[#38bdf8]/20 rounded-2xl p-3.5 relative overflow-hidden">
              {/* Map Header Overlay */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#38bdf8]">
                    {leftView === 'scene'
                      ? 'Cabin Window • Khung cảnh cửa sổ'
                      : leftView === 'cabin'
                        ? 'Passenger Cabin • Khoang hành khách'
                        : 'Flight Tracker • Bản đồ bay trực tiếp'}
                  </div>
                  <div className="text-sm font-bold text-slate-200 mt-0.5">
                    {departure} ({depCode}) → {destination} ({dstCode})
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div role="tablist" aria-label="Chế độ hiển thị chuyến bay" className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={leftView === 'scene'}
                      onClick={() => setLeftView('scene')}
                      className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                        leftView === 'scene' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Cửa sổ
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={leftView === 'radar'}
                      onClick={() => setLeftView('radar')}
                      className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                        leftView === 'radar' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Radar
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={leftView === 'cabin'}
                      onClick={() => setLeftView('cabin')}
                      className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                        leftView === 'cabin' ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Khoang ({passengers.length})
                    </button>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-emerald-400 tabular-nums">
                      {Math.round(pct)}%
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Còn {remainingDistanceKm.toLocaleString('en-US')} km
                    </div>
                  </div>
                </div>
              </div>

              {leftView === 'cabin' ? (
                <div className="my-1 flex-1 overflow-y-auto rounded-xl border border-white/10 bg-[#081024] p-3">
                  {seatWarning && (
                    <p className="mb-2 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200">
                      {seatWarning}
                    </p>
                  )}
                  <SeatMapPicker mode="live" dark selectedSeat={seat} passengers={passengers} />
                </div>
              ) : leftView === 'scene' ? (
                <div
                  data-focus-paused={isPaused || reduceMotion ? 'true' : 'false'}
                  className="relative flex-1 min-h-56 overflow-hidden rounded-xl border border-white/10 my-1 bg-[#081024]"
                >
                  {/* Real YouTube airplane study video (falls back to local loop/image when reduceMotion or offline) */}
                  {reduceMotion ? (
                    <img
                      src="/images/focus/flight.jpg"
                      alt={`Khung cảnh cửa sổ chuyến bay ${depCode} đến ${dstCode}`}
                      className={`h-full w-full object-cover ${isPaused ? 'brightness-75' : readingLamp ? 'brightness-105' : 'brightness-90'}`}
                    />
                  ) : !ytFailed ? (
                    <div className={`relative h-full w-full min-h-60 transition-[filter] duration-700 ${isPaused ? 'brightness-75' : ''}`}>
                      <YouTubePlayer
                        videoId={flightVideo.id}
                        endSeconds={endSecondsFor(flightVideo, duration)}
                        onReady={(player) => {
                          ytPlayerRef.current = player;
                          if (player) {
                            if (ytMuted) player.mute?.();
                            else {
                              player.unMute?.();
                              player.setVolume?.(65);
                            }
                            if (!isPaused) player.playVideo();
                          }
                        }}
                        onEnded={() => {
                          ytPlayerRef.current?.seekTo(0, true);
                          ytPlayerRef.current?.playVideo();
                        }}
                        onError={() => setYtFailed(true)}
                      />
                      {/* Scene switcher & video sound toggle */}
                      <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
                        <div className="inline-flex rounded-full border border-white/15 bg-black/60 p-0.5 text-[10px] font-bold backdrop-blur-xs">
                          {flightVideos.map((sc, idx) => (
                            <button
                              key={sc.id}
                              type="button"
                              title={`${sc.label} · video dài ${sc.minutes} phút, phát đúng ${duration} phút của chuyến bay`}
                              onClick={() => {
                                setYtFailed(false);
                                setYtSceneIdx(idx);
                              }}
                              className={`rounded-full px-2 py-0.5 transition-colors cursor-pointer ${
                                ytSceneIdx === idx ? 'bg-[#38bdf8] text-slate-950' : 'text-slate-200 hover:text-white'
                              }`}
                            >
                              {sc.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setYtMuted((m) => !m)}
                          title={ytMuted ? 'Bật tiếng gốc video' : 'Tắt tiếng gốc video'}
                          aria-label={ytMuted ? 'Bật tiếng gốc video' : 'Tắt tiếng gốc video'}
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black/60 text-slate-200 hover:text-white backdrop-blur-xs cursor-pointer"
                        >
                          {ytMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3 text-[#38bdf8]" />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <video
                      ref={cabinVideoRef}
                      src="/videos/focus/flight-cabin.mp4"
                      poster="/images/focus/flight.jpg"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className={`h-full w-full object-cover transition-[filter] duration-700 ${
                        isPaused ? 'brightness-75' : readingLamp ? 'brightness-105' : 'brightness-90'
                      }`}
                    />
                  )}

                  {/* Dynamic sky & drifting clouds only for local cabin fallback */}
                  {(reduceMotion || ytFailed) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[21%] top-[15%] h-[50%] w-[24%] overflow-hidden rounded-[44%]"
                    style={{
                      background:
                        pct < 20
                          ? 'linear-gradient(180deg, rgba(88,28,135,0.22), rgba(249,115,22,0.18))'
                          : pct >= 80
                            ? 'linear-gradient(180deg, rgba(56,189,248,0.18), rgba(251,191,36,0.24))'
                            : 'linear-gradient(180deg, rgba(15,23,42,0.18), rgba(30,58,138,0.12))',
                    }}
                  >
                    <span className="fs-anim fs-star absolute left-[22%] top-[18%] h-1 w-1 rounded-full bg-white/90 shadow-[0_0_6px_#fff]" />
                    <span className="fs-anim fs-star t2 absolute left-[68%] top-[28%] h-1 w-1 rounded-full bg-sky-200/90 shadow-[0_0_5px_#bae6fd]" />
                    <span className="fs-anim fs-star absolute left-[45%] top-[12%] h-0.5 w-0.5 rounded-full bg-amber-100/80" />
                    <div className="fs-anim fs-cloud-drift absolute top-[48%] h-7 w-24 rounded-full bg-white/18 blur-md" />
                    <div className="fs-anim fs-cloud-drift slow absolute top-[62%] h-8 w-28 rounded-full bg-sky-100/14 blur-md" />
                  </div>
                  )}

                  {/* Warm overhead reading lamp glow onto the study notebook */}
                  {readingLamp && (reduceMotion || ytFailed) && (
                    <div
                      aria-hidden="true"
                      className="fs-anim fs-lamp-glow pointer-events-none absolute left-[35%] top-[6%] h-[78%] w-[36%] mix-blend-screen"
                      style={{
                        background:
                          'radial-gradient(ellipse at 55% 15%, rgba(253,224,71,0.26) 0%, rgba(251,146,60,0.12) 45%, transparent 75%)',
                      }}
                    />
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060c1c]/85 via-transparent to-[#060c1c]/20" />

                  {/* Captain / cabin status chip */}
                  <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-xs">
                    <span className={`h-1.5 w-1.5 rounded-full ${isPaused ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                    {isPaused
                      ? 'Đang tạm giữ độ cao · Nhấn Tiếp tục để bay tiếp'
                      : pct < 15
                        ? 'Cơ trưởng: Chúc bạn phiên học thật tập trung'
                        : pct < 85
                          ? 'Đang bay êm ở tầng bình lưu · Giữ vững nhịp nhé'
                          : 'Chuẩn bị hạ cánh · Hoàn tất những ý cuối cùng'}
                  </div>

                  {/* Mini flight route bar with moving plane */}
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2.5 text-[11px] font-bold text-slate-200">
                    <span className="rounded-full bg-black/55 px-2.5 py-1 backdrop-blur-xs">{depCode}</span>
                    <div className="relative h-1.5 flex-1 rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#34d399] transition-[width] duration-700"
                        style={{ width: `${pct}%` }}
                      />
                      <span
                        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[#38bdf8] text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.7)] transition-[left] duration-700"
                        style={{ left: `${Math.min(98, Math.max(2, pct))}%` }}
                      >
                        <Plane className="h-3 w-3 rotate-45" aria-hidden="true" />
                      </span>
                    </div>
                    <span className="rounded-full bg-black/55 px-2.5 py-1 backdrop-blur-xs">{dstCode}</span>
                  </div>
                </div>
              ) : (
              /* SVG Radar Map with Grid & Great-Circle Arc */
              <div className="flex-1 flex items-center my-1">
                <svg viewBox="0 0 500 175" className="w-full h-48 md:h-56">
                <defs>
                  <linearGradient id="flightTrailGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                  <pattern id="radarGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <path
                      d="M 25 0 L 0 0 0 25"
                      fill="none"
                      stroke="rgba(56,189,248,0.08)"
                      strokeWidth="0.7"
                    />
                  </pattern>
                </defs>

                {/* Lat/Lng Grid */}
                <rect width="500" height="175" fill="url(#radarGrid)" rx="8" />

                {/* Radar Range Rings around Destination */}
                <circle
                  cx="468"
                  cy="115"
                  r="24"
                  fill="none"
                  stroke="rgba(52,211,153,0.15)"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
                />
                <circle
                  cx="468"
                  cy="115"
                  r="48"
                  fill="none"
                  stroke="rgba(52,211,153,0.09)"
                  strokeWidth="0.8"
                />

                {/* Planned dashed arc */}
                <path
                  d="M 32 115 Q 250 20 468 115"
                  fill="none"
                  stroke="rgba(148,163,184,0.28)"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />

                {/* Completed glowing arc */}
                <path
                  d="M 32 115 Q 250 20 468 115"
                  fill="none"
                  stroke="url(#flightTrailGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray={`${pct} 100`}
                />

                {/* Origin & Destination Airport Markers */}
                <circle cx="32" cy="115" r="4.5" fill="#38bdf8" />
                <circle cx="32" cy="115" r="9" fill="#38bdf8" opacity="0.22" />
                <text
                  x="32"
                  y="136"
                  textAnchor="middle"
                  fill="#93c5fd"
                  fontSize="11"
                  fontWeight="800"
                >
                  {depCode}
                </text>

                <circle cx="468" cy="115" r="4.5" fill="#34d399" />
                <circle cx="468" cy="115" r="9" fill="#34d399" opacity="0.2" />
                <text
                  x="468"
                  y="136"
                  textAnchor="middle"
                  fill="#6ee7b7"
                  fontSize="11"
                  fontWeight="800"
                >
                  {dstCode}
                </text>

                {/* Moving Plane + Live Callout Tag */}
                <g
                  transform={`translate(${arcPos.x}, ${arcPos.y})`}
                  style={{ transition: reduceMotion ? 'none' : 'transform 0.9s linear' }}
                >
                  <g transform={`rotate(${arcPos.angleDeg})`}>
                    <circle r="13" fill="rgba(56,189,248,0.22)" />
                    <path
                      d="M -9 -2 L 3 -2 L 9 0 L 3 2 L -9 2 L -11 6 L -8 6 L -4 2 L 1 2 L -2 10 L 1 10 L 6 2 L 10 0 L 6 -2 L 1 -10 L -2 -10 L 1 -2 L -4 -2 L -8 -6 L -11 -6 Z"
                      fill="#ffffff"
                    />
                  </g>
                </g>
                </svg>
              </div>
              )}

              {/* Linear Flight Progress Footer */}
              <div className="mt-2 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>Đã bay: {Math.max(0, routeDistanceKm - remainingDistanceKm).toLocaleString('en-US')} km</span>
                <span>Tổng chặng: {routeDistanceKm.toLocaleString('en-US')} km</span>
              </div>
            </div>

            {/* Right: Countdown + Flight Instruments + Controls (5 cols) */}
            <div className="lg:col-span-5 h-full flex flex-col justify-between space-y-3">
              {/* Countdown Display */}
              <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 text-center">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#38bdf8] mb-1">
                  Thời gian còn lại đến {dstCode}
                </div>
                <div
                  className={`text-5xl font-black tabular-nums tracking-tight ${
                    isPaused ? 'text-slate-400' : 'text-white'
                  }`}
                >
                  {m.toString().padStart(2, '0')}:{s.toString().padStart(2, '0')}
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2.5">
                  <div
                    className="h-full bg-gradient-to-r from-[#38bdf8] to-[#34d399] rounded-full transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* 2x2 Telemetry Instrument Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <Gauge className="w-3 h-3 text-sky-400" /> Độ cao (ALT)
                  </div>
                  <div className="text-sm font-black tabular-nums mt-0.5">
                    {altitudeFt.toLocaleString('en-US')} ft
                  </div>
                </div>
                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <Compass className="w-3 h-3 text-sky-400" /> Tốc độ (GS)
                  </div>
                  <div className="text-sm font-black tabular-nums mt-0.5">
                    {isPaused ? '0' : '880'} km/h
                  </div>
                </div>
                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-400" /> Hạ cánh (ETA)
                  </div>
                  <div className="text-sm font-black tabular-nums mt-0.5 text-emerald-300">
                    {formatClock(etaTs)}
                  </div>
                </div>
                <div className="bg-white/[0.04] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Nhiệt độ ngoài
                  </div>
                  <div className="text-sm font-black tabular-nums mt-0.5 text-sky-200">
                    {outsideTempC}°C
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2.5">
                {isPaused ? (
                  <button
                    onClick={handleResume}
                    className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm rounded-xl shadow-lg transition-transform active:scale-95 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Tiếp tục bay
                  </button>
                ) : (
                  <button
                    onClick={handlePause}
                    className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm rounded-xl shadow-lg transition-transform active:scale-95 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Pause className="w-4 h-4 fill-current" />
                    Tạm dừng
                  </button>
                )}
                <button
                  onClick={() => setShowAbortModal(true)}
                  className="px-4 py-3 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-rose-200 font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Hạ cánh khẩn cấp
                </button>
              </div>
            </div>
          </div>

          {/* Emergency Landing Confirmation Modal */}
          {showAbortModal &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Xác nhận hạ cánh khẩn cấp"
                className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={() => setShowAbortModal(false)}
              >
                <div
                  className="bg-slate-900 border border-white/15 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-lg text-white">Xác nhận hạ cánh khẩn cấp?</h4>
                      <p className="text-xs text-slate-400">
                        Chuyến bay {flightCode} ({depCode} → {dstCode})
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Phiên tập trung chưa đạt mục tiêu {duration} phút. Nếu dừng ngay, nhật ký bay sẽ ghi nhận chuyến bay ở trạng thái <strong>Hạ cánh sớm</strong>.
                  </p>
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAbortModal(false)}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-bold text-white cursor-pointer"
                    >
                      Tiếp tục bay
                    </button>
                    <button
                      type="button"
                      onClick={confirmEmergencyLanding}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-sm font-bold text-white cursor-pointer"
                    >
                      Hạ cánh ngay
                    </button>
                  </div>
                </div>
              </div>,
              document.body,
            )}
        </div>
      )}

      {/* ================= FLIGHT LOGBOOK MODAL ================= */}
      {showLogbook &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nhật ký chuyến bay gần đây"
            className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowLogbook(false)}
          >
            <div
              className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl max-w-2xl w-full max-h-[82vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[var(--text-primary)]">
                      Nhật ký chuyến bay gần đây
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Nhấn Esc hoặc ra ngoài để đóng
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLogbook(false)}
                  aria-label="Đóng nhật ký bay"
                  className="p-2 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Summary Stats Strip */}
              {history.length > 0 && (
                <div className="px-5 pt-4 grid grid-cols-3 gap-3">
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl p-3 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase">
                      Tổng chuyến
                    </div>
                    <div className="text-lg font-black text-[var(--text-primary)] tabular-nums mt-0.5">
                      {logbookStats.total}
                    </div>
                  </div>
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl p-3 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase">
                      Hạ cánh an toàn
                    </div>
                    <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {logbookStats.completed}/{logbookStats.total}
                    </div>
                  </div>
                  <div className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl p-3 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase">
                      Tổng tập trung
                    </div>
                    <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                      {logbookStats.totalMinutes}p
                    </div>
                  </div>
                </div>
              )}

              <div className="p-5 overflow-y-auto space-y-3">
                {history.length === 0 ? (
                  <div className="text-center py-10 text-sm text-[var(--text-muted)]">
                    Chưa có chuyến bay nào được ghi nhận. Hãy cất cánh chuyến đầu tiên của bạn!
                  </div>
                ) : (
                  history.slice(0, 15).map((h) => {
                    const isCompleted = h.status === 'completed';
                    return (
                      <div
                        key={h.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl gap-3"
                      >
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                              isCompleted
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              <AlertTriangle className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-xs px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border)] tracking-wider">
                                {getAirportCode(h.departure)} → {getAirportCode(h.destination)}
                              </span>
                              <span className="font-bold text-sm text-[var(--text-primary)]">
                                {h.departure} → {h.destination}
                              </span>
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] font-medium mt-1">
                              {new Date(h.createdAt).toLocaleString('vi-VN')} •{' '}
                              <span
                                className={
                                  isCompleted
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-500'
                                }
                              >
                                {isCompleted ? 'Đã hạ cánh' : 'Hạ cánh sớm'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-5 text-sm font-bold self-end sm:self-center">
                          <div className="text-center">
                            <div className="text-[10px] text-[var(--text-muted)] uppercase">
                              Mục tiêu
                            </div>
                            <div className="text-[var(--text-primary)] tabular-nums">
                              {h.targetMinutes}p
                            </div>
                          </div>
                          <div className="text-center">
                            <div className="text-[10px] text-[var(--text-muted)] uppercase">
                              Thực tế
                            </div>
                            <div
                              className={`tabular-nums ${
                                isCompleted
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-500'
                              }`}
                            >
                              {h.actualMinutes}p
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
