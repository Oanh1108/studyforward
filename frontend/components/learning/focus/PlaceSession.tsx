"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Users, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_MINUTES, DURATIONS, FLIGHT_STOPS, STATIONS, candleLeft, modeInfo, msToNextStation, trainPosition, type FocusMode } from '@/lib/focus/modes';
import { formatClock } from '@/lib/focus/timer';
import { focusApi, type CabinPassenger } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';
import { endSecondsFor, nextVideo, videosAbout, withWatched, type SceneVideo } from '@/lib/focus/sceneVideos';
import { CABIN_EVENT, loadSeat, saveSeat } from '@/lib/focus/presence';
import { useFocusRun } from './useFocusRun';
import { CameraButton } from '../../presence/CameraButton';
import { CameraSelfView } from '../../presence/CameraSelfView';
import './focus-scenes.css';

const SCENE_IMAGES: Record<FocusMode, string> = {
  flight: '/images/focus/flight.jpg',
  train: '/images/focus/train.jpg',
  cafe: '/images/focus/cafe.jpg',
  library: '/images/focus/library.jpg',
  free: '/images/focus/free.jpg',
};

const PLACE_SEATS: Record<FocusMode, string[]> = {
  flight: ['12A', '12C', '12D', '12F', '14A', '14C', '14D', '14F', '15A', '15C', '15D', '15F', '16A', '16C', '16D', '16F', '17A', '17F'],
  train: ['T1A', 'T1B', 'T1C', 'T1D', 'T2A', 'T2B', 'T2C', 'T2D', 'T3A', 'T3B', 'T3C', 'T3D', 'T4A', 'T4B', 'T4C', 'T4D', 'T5A', 'T5B'],
  cafe: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09', 'B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18'],
  library: ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D11', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17', 'D18'],
  free: ['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08', 'F09', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17', 'F18'],
};

const COPY: Record<FocusMode, { title: string; sound: string; start: string; ask: string; prompt: string; doneBlurb: string; seatTitle: string }> = {
  flight: {
    title: 'Chuyến bay tập trung • Khoang yên tĩnh',
    sound: 'Tiếng máy bay',
    start: 'Cất cánh',
    ask: 'Chọn quãng đường',
    prompt: 'Bạn học gì trên chuyến bay này? (không bắt buộc)',
    doneBlurb: 'Máy bay đã hạ cánh.',
    seatTitle: 'Chọn ghế trên máy bay',
  },
  train: {
    title: 'Tàu hỏa Bắc – Nam • Toa yên tĩnh',
    sound: 'Tiếng ray tàu',
    start: 'Lên tàu',
    ask: 'Chọn quãng đường',
    prompt: 'Bạn học gì trên chuyến tàu này? (không bắt buộc)',
    doneBlurb: 'Tàu đã về ga cuối.',
    seatTitle: 'Chọn ghế trên toa tàu',
  },
  cafe: {
    title: 'Quán cà phê Mưa • Góc cửa sổ',
    sound: 'Tiếng mưa và quán',
    start: 'Gọi ly cà phê',
    ask: 'Chọn cỡ ly',
    prompt: 'Bạn học gì ở quán này? (không bắt buộc)',
    doneBlurb: 'Ly cà phê đã đầy.',
    seatTitle: 'Chọn bàn trong quán',
  },
  library: {
    title: 'Thư viện đêm • Khu đọc sách',
    sound: 'Tiếng đồng hồ',
    start: 'Thắp nến',
    ask: 'Chọn độ dài ngọn nến',
    prompt: 'Bạn học gì tối nay? (không bắt buộc)',
    doneBlurb: 'Ngọn nến đã cháy hết.',
    seatTitle: 'Chọn bàn đọc sách',
  },
  free: {
    title: 'Không gian tự do • Học theo ý bạn',
    sound: 'Tiếng đồng hồ',
    start: 'Bắt đầu học',
    ask: 'Chọn thời gian học',
    prompt: 'Bạn học gì hôm nay? (không bắt buộc)',
    doneBlurb: 'Hoàn thành phiên học tự do.',
    seatTitle: 'Chọn góc học tự do',
  },
};

const pct = (n: number) => `${Math.round(Math.min(1, Math.max(0, n)) * 100)}%`;

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function PlaceSeatGrid({
  mode,
  selectedSeat,
  passengers,
  onSelect,
  readonly = false,
  compact = false,
}: {
  mode: FocusMode;
  selectedSeat: string;
  passengers: CabinPassenger[];
  onSelect?: (seat: string) => void;
  readonly?: boolean;
  compact?: boolean;
}) {
  const seats = PLACE_SEATS[mode];
  const bySeat = new Map(passengers.map((p) => [p.seat.toUpperCase(), p]));

function SeatArt({
  state,
  compact,
}: {
  state: 'me' | 'taken' | 'empty';
  compact?: boolean;
}) {
  const fill =
    state === 'me'
      ? '#fbbf24'
      : state === 'taken'
        ? 'rgba(16, 185, 129, 0.26)'
        : 'var(--fs-panel-2)';
  const cushion =
    state === 'me'
      ? '#f59e0b'
      : state === 'taken'
        ? 'rgba(16, 185, 129, 0.42)'
        : 'rgba(255, 255, 255, 0.06)';
  const stroke =
    state === 'me'
      ? '#d97706'
      : state === 'taken'
        ? 'rgba(52, 211, 153, 0.7)'
        : 'var(--fs-border)';

  return (
    <svg
      viewBox="0 0 44 44"
      aria-hidden="true"
      className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} shrink-0 transition-transform group-hover:scale-105`}
    >
      {/* Chân ghế */}
      <path d="M12 34 L12 40 M32 34 L32 40" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      {/* Tựa lưng ghế */}
      <rect x="10" y="5" width="24" height="20" rx="5" fill={fill} stroke={stroke} strokeWidth="1.8" />
      {/* Tay vịn hai bên */}
      <rect x="6" y="18" width="5" height="13" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <rect x="33" y="18" width="5" height="13" rx="2.5" fill={fill} stroke={stroke} strokeWidth="1.6" />
      {/* Đệm ngồi */}
      <rect x="9" y="25" width="26" height="9" rx="3.5" fill={cushion} stroke={stroke} strokeWidth="1.8" />
    </svg>
  );
}

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fs-muted)]">
        <span>{readonly ? COPY[mode].seatTitle.replace('Chọn ', '').replace(/^./, (c) => c.toUpperCase()) : `${COPY[mode].seatTitle} (tùy chọn)`}</span>
        <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> {passengers.length} người đang học
        </span>
      </div>
      <div className={compact ? 'grid grid-cols-4 gap-1.5' : 'grid grid-cols-4 gap-2 sm:grid-cols-6'}>
        {seats.map((code) => {
          const occ = bySeat.get(code);
          const isMe = occ ? Boolean(occ.isMe) : code === selectedSeat;
          const taken = Boolean(occ && !occ.isMe);
          const disabled = readonly || taken;
          const seatState = isMe ? 'me' : taken ? 'taken' : 'empty';
          return (
            <button
              key={code}
              type="button"
              disabled={disabled}
              title={
                isMe
                  ? `Chỗ ${code} (Của bạn)`
                  : taken && occ
                    ? `${occ.name} · Đang học ${occ.targetMinutes}p${occ.topic ? ` (${occ.topic})` : ''}`
                    : `Chỗ ${code} · Trống`
              }
              onClick={() => !disabled && onSelect?.(code)}
              className={`group relative flex ${compact ? 'h-10' : 'h-13'} flex-col items-center justify-center rounded-xl transition-all ${
                isMe
                  ? 'text-slate-950 drop-shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                  : taken
                    ? 'cursor-not-allowed text-emerald-200'
                    : 'cursor-pointer text-[var(--fs-text)] hover:text-[var(--fs-accent)]'
              }`}
            >
              <SeatArt state={seatState} compact={compact} />
              <span className="pointer-events-none absolute inset-x-0 top-[22%] flex flex-col items-center justify-center leading-none">
                {taken && occ ? (
                  <>
                    <span className="text-[9px] font-black">{initialsOf(occ.name)}</span>
                    <span className="mt-0.5 text-[8px] opacity-80">{code}</span>
                  </>
                ) : isMe ? (
                  <>
                    <span className="text-[9px] font-black">Bạn</span>
                    <span className="mt-0.5 text-[8px] font-bold opacity-85">{code}</span>
                  </>
                ) : (
                  <span className="mt-1 text-[10px] font-extrabold">{code}</span>
                )}
              </span>
              {taken && <span className="absolute right-1 top-0.5 h-2 w-2 rounded-full bg-emerald-400" />}
            </button>
          );
        })}
      </div>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--fs-muted)]" aria-label="Chú thích màu ghế">
        {(
          [
            ['Ghế của bạn', 'me'],
            ['Người khác', 'taken'],
            ['Còn trống', 'empty'],
          ] as const
        ).map(([name, state]) => (
          <li key={name} className="inline-flex items-center gap-1">
            <span className="inline-flex h-4 w-4 items-center justify-center [&>svg]:!h-4 [&>svg]:!w-4" aria-hidden="true">
              <SeatArt state={state} compact />
            </span>
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SceneStage({
  mode,
  progress,
  paused,
  showControls,
  video,
  minutes = 25,
  studied = 0,
  muted = false,
  ytFailed = false,
  onYtFailed,
  onPlayingChange,
  customVideoId,
  ytInput,
  onYtSubmit,
  ytError,
}: {
  mode: FocusMode;
  progress: number;
  paused?: boolean;
  showControls?: boolean;
  /** The ambience video of this session; without one the picture of the place is shown. */
  video?: SceneVideo;
  /** The length of the session: the video stops when it is over. */
  minutes?: number;
  /** Seconds of the session already studied. */
  studied?: number;
  muted?: boolean;
  ytFailed?: boolean;
  onYtFailed?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  customVideoId?: string | null;
  ytInput?: string;
  onYtSubmit?: (raw: string) => void;
  ytError?: string | null;
}) {
  const [draftLink, setDraftLink] = useState(ytInput ?? '');
  const ytRef = useRef<YouTubePlayerInstance | null>(null);
  const activeVideoId = mode === 'free' ? (customVideoId ?? null) : video?.id ?? null;
  const endSeconds = mode === 'free' ? undefined : endSecondsFor(video, minutes);

  // The player is gone while the screen is closed, so on coming back it is put where the study clock is. Many of these
  // videos count down on screen, and starting them from zero again would show a different time from the session.
  const studiedRef = useRef(studied);
  useEffect(() => {
    studiedRef.current = studied;
  }, [studied]);
  const catchUp = useCallback(
    (player: YouTubePlayerInstance) => {
      const at = endSeconds ? studiedRef.current % endSeconds : studiedRef.current;
      // a few seconds are not worth a reload of the picture
      if (Math.abs((player.getCurrentTime?.() ?? 0) - at) > 3) player.seekTo(at, true);
    },
    [endSeconds],
  );
  // a phone stops the video in the background while the clock goes on
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && ytRef.current) catchUp(ytRef.current);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [catchUp]);

  useEffect(() => {
    const yt = ytRef.current;
    if (!yt) return;
    if (paused) yt.pauseVideo();
    else yt.playVideo();
  }, [paused]);

  useEffect(() => {
    const yt = ytRef.current;
    if (!yt) return;
    if (muted) yt.mute?.();
    else {
      yt.unMute?.();
      yt.setVolume?.(65);
    }
  }, [muted]);

  const bar = (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/15">
      <div className="h-full bg-[var(--fs-accent-hi)] transition-[width] duration-500" style={{ width: pct(progress) }} />
    </div>
  );

  return (
    <div className="relative space-y-2">
      {showControls && <CameraSelfView className="absolute right-3 top-3 z-10" />}
      {showControls && mode === 'free' && onYtSubmit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onYtSubmit(draftLink);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            value={draftLink}
            onChange={(e) => setDraftLink(e.target.value)}
            placeholder="Dán link YouTube..."
            aria-label="Link YouTube để học"
            className="h-7 w-56 rounded-full border border-[var(--fs-border)] bg-[var(--fs-panel-2)] px-3 text-[11px] text-[var(--fs-text)] placeholder:text-[var(--fs-muted)] focus:border-[var(--fs-accent)] focus:outline-none"
          />
          <button
            type="submit"
            className="h-7 rounded-full bg-[var(--fs-accent)] px-3 text-[11px] font-bold text-[var(--fs-ink)] cursor-pointer"
          >
            Phát
          </button>
        </form>
      )}
      {ytError && showControls && (
        <p className="text-xs font-medium text-amber-300">{ytError}</p>
      )}

      {showControls && activeVideoId && !ytFailed ? (
        <div className={`fs-stage relative aspect-video w-full max-h-[calc(100dvh-10rem)] overflow-hidden ${paused ? 'brightness-75' : ''}`}>
          <YouTubePlayer
            videoId={activeVideoId}
            endSeconds={endSeconds}
            onReady={(p) => {
              ytRef.current = p;
              if (p) {
                if (muted) p.mute?.();
                else {
                  p.unMute?.();
                  p.setVolume?.(65);
                }
                catchUp(p);
                if (!paused) p.playVideo();
                else p.pauseVideo();
              }
            }}
            onEnded={() => {
              ytRef.current?.seekTo(0, true);
              ytRef.current?.playVideo();
            }}
            onError={() => onYtFailed?.()}
            onPlayingChange={onPlayingChange}
          />
          {bar}
        </div>
      ) : (
        <div className="fs-stage relative aspect-video w-full max-h-[calc(100dvh-10rem)] overflow-hidden">
          <img
            src={SCENE_IMAGES[mode]}
            alt={`Khung cảnh ${mode}`}
            className={`h-full w-full object-cover transition-transform duration-1000 ${paused ? 'scale-100 brightness-90' : 'scale-[1.03]'}`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15" />
          {bar}
        </div>
      )}

    </div>
  );
}

/** One place: choose the time & seat, study with real YouTube ambience & peers, and log the minutes. */
export function PlaceSession({ mode, onBack }: { mode: FocusMode; onBack: () => void }) {
  const copy = COPY[mode];
  const { ready, run, outcome, paused, progress, remaining, elapsed, start, togglePause, finish, retry, dismiss } = useFocusRun(mode);
  const [minutes, setMinutes] = useState<number>(DEFAULT_MINUTES);
  const [label, setLabel] = useState('');
  // '' until one is picked or given out by the server
  const [seat, setSeat] = useState('');
  const [passengers, setPassengers] = useState<CabinPassenger[]>([]);
  const [confirmStop, setConfirmStop] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [ytInput, setYtInput] = useState('');
  const [customYtId, setCustomYtId] = useState<string | null>(null);
  const [ytError, setYtError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [ytFailed, setYtFailed] = useState(false);
  const [watched, setWatched] = useState<string[]>([]);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);

  const watchedKey = () => `focus:watched:v1:${mode}:${currentOwner(window.localStorage, window.sessionStorage)}`;
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(watchedKey()) ?? '[]');
      if (Array.isArray(saved)) setWatched(saved.filter((id): id is string => typeof id === 'string'));
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (mode !== 'free') return;
    try {
      const savedLink = window.localStorage.getItem(`focus:free-yt:v1:${currentOwner(window.localStorage, window.sessionStorage)}`) ?? '';
      if (savedLink) {
        setYtInput(savedLink);
        setCustomYtId(extractYouTubeId(savedLink));
      }
    } catch {
      /* ignore */
    }
  }, [mode]);

  const applyCustomYt = (raw: string) => {
    const trimmed = raw.trim();
    setYtInput(trimmed);
    if (!trimmed) {
      setCustomYtId(null);
      setYtError(null);
      // an emptied box means no link: forget it, or it would come back the next time the space is opened
      try {
        window.localStorage.removeItem(`focus:free-yt:v1:${currentOwner(window.localStorage, window.sessionStorage)}`);
      } catch {
        /* ignore */
      }
      return;
    }
    const id = extractYouTubeId(trimmed);
    if (!id) {
      setYtError('Link YouTube chưa đúng định dạng.');
      return;
    }
    setYtError(null);
    setCustomYtId(id);
    try {
      window.localStorage.setItem(`focus:free-yt:v1:${currentOwner(window.localStorage, window.sessionStorage)}`, trimmed);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const saved = loadSeat(window.localStorage, currentOwner(window.localStorage, window.sessionStorage));
    if (PLACE_SEATS[mode].includes(saved)) setSeat(saved);
  }, [mode]);
  useEffect(() => {
    if (!run) setConfirmStop(false);
  }, [run]);

  useEffect(() => {
    if (!immersive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImmersive(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [immersive]);

  const running = run !== null && outcome === null;

  // who else is here; this learner's own heartbeat is sent app-wide, by CabinHeartbeat
  useEffect(() => {
    let alive = true;
    const show = (list: CabinPassenger[]) => {
      if (!alive) return;
      setPassengers(list);
      // the server may have moved us to another seat
      const mine = list.find((p) => p.isMe)?.seat;
      if (mine) setSeat(mine);
    };
    const sync = async () => show(await focusApi.getCabin(mode));
    const onCabin = (e: Event) => show((e as CustomEvent<CabinPassenger[]>).detail.filter((p) => p.mode === mode));
    void sync();
    const timer = setInterval(sync, 20_000);
    window.addEventListener(CABIN_EVENT, onCabin);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(CABIN_EVENT, onCabin);
    };
  }, [mode]);

  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    const placeName = mode === 'free' ? 'Học tự do' : modeInfo(mode).name;
    document.title = `${paused ? 'Tạm dừng' : formatClock(remaining)} · ${placeName} | StudyForward`;
    return () => {
      document.title = prev;
    };
  }, [running, paused, remaining, mode]);

  useEffect(() => {
    if (!immersive && !running) return;
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => {
      delete document.documentElement.dataset.hideFloatingChat;
    };
  }, [immersive, running]);

  const duration = run ? Math.round(run.durationMs / 60_000) : minutes;

  // no picker anywhere: each session draws a video at random, preferring ones not watched yet
  const rotates = mode !== 'free';
  const stations = mode === 'train' ? STATIONS : mode === 'flight' ? FLIGHT_STOPS : null;
  // the start time is the draw: it survives a pause and a reload
  const video = rotates ? nextVideo(videosAbout(mode, duration), watched, brokenIds, run?.startedAt ?? 0) : undefined;
  const activeVideoId = mode === 'free' ? (customYtId ?? null) : video?.id ?? null;
  // a video that will not play: go on to another one; the learner's own link falls back to the picture
  const onVideoFailed = () => (rotates && video ? setBrokenIds((ids) => [...ids, video.id]) : setYtFailed(true));

  const completed = outcome?.status === 'completed';
  useEffect(() => {
    if (!completed || !rotates || !activeVideoId) return;
    const next = withWatched(watched, activeVideoId);
    setWatched(next);
    try {
      window.localStorage.setItem(watchedKey(), JSON.stringify(next));
    } catch {
      /* ignore */
    }
    // once per finished session, with what was playing when it finished
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completed]);

  // the video and the study clock stop and go together
  const followVideo = (playing: boolean) => {
    if (playing === paused) togglePause();
  };

  if (!ready) return <div className="fs-shell" aria-busy="true" style={{ minHeight: 320 }} />;

  const shownProgress = run ? progress : 0;
  // a seat picked earlier may have been taken since
  const mySeat = passengers.some((p) => !p.isMe && p.seat === seat) ? '' : seat;
  const trip = stations ? trainPosition(shownProgress, stations) : null;

  const shellClass = immersive
    ? 'fs-shell fixed inset-0 z-[60] overflow-y-auto rounded-none border-0'
    : 'fs-shell';

  const topbar = (
    <header className="fs-topbar">
      <button
        type="button"
        onClick={() => {
          setImmersive(false);
          onBack();
        }}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold text-[var(--fs-muted)] transition-colors hover:bg-white/5 hover:text-[var(--fs-text)] cursor-pointer"
      >
        ← Sân chơi tập trung
      </button>
      <div className="fs-brand">
        <span>{copy.title.split('•')[0].trim()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {running && activeVideoId && !ytFailed && (
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="fs-pill"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--fs-accent-hi)]" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => setImmersive((v) => !v)}
          aria-pressed={immersive}
          title={immersive ? 'Thu nhỏ (Esc)' : 'Toàn màn hình'}
          className="fs-pill"
        >
          {immersive ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </header>
  );

  const controls = (
    <div className="fs-controls">
      <button type="button" className="fs-btn fs-btn-primary" onClick={togglePause}>{paused ? 'Tiếp tục' : 'Tạm dừng'}</button>
      {!paused && <CameraButton className="fs-btn fs-btn-ghost inline-flex items-center justify-center gap-2" />}
      {confirmStop ? (
        <>
          <button type="button" className="fs-btn fs-btn-stop" onClick={() => finish('aborted')}>Dừng và lưu {Math.floor(elapsed / 60_000)} phút</button>
          <button type="button" className="fs-btn fs-btn-ghost" onClick={() => setConfirmStop(false)}>Học tiếp</button>
        </>
      ) : (
        <button type="button" className="fs-btn fs-btn-stop" onClick={() => setConfirmStop(true)}>Dừng sớm</button>
      )}
    </div>
  );

  const progressBar = (
    <div className="fs-progress">
      <div className="fs-progress-meta">
        <span>Đã học {formatClock(elapsed)}</span>
        <span>Tiến độ phiên: {pct(shownProgress)}</span>
      </div>
      <div className="fs-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shownProgress * 100)} aria-label="Tiến độ phiên học"><i style={{ width: pct(shownProgress) }} /></div>
    </div>
  );

  if (outcome) {
    const done = outcome.status === 'completed';
    return (
      <div className={shellClass}>
        {topbar}
        <div className="fs-focus">
          <SceneStage mode={mode} progress={done ? 1 : shownProgress} paused />
          <div className="fs-hud">
            <div className="fs-hud-top">
              <span className="fs-pill warm">{done ? 'Hoàn thành' : 'Dừng sớm'}</span>
              <div className="fs-sub">{done ? copy.doneBlurb : 'Bạn đã dừng giữa chừng.'}</div>
              <div className="fs-big">{outcome.minutes} phút</div>
              <div className="fs-label">{outcome.minutes > 0 ? 'đã được tính vào mục tiêu hôm nay và nhật ký.' : 'Chưa đủ một phút nên chưa được tính.'}</div>
              {outcome.error && <p role="alert" className="fs-note bad">Chưa lưu được vào nhật ký. Kiểm tra mạng rồi bấm Lưu lại, số phút học vẫn được giữ.</p>}
              {outcome.saved && <p role="status" className="fs-note good">Đã lưu vào nhật ký.</p>}
            </div>
            <div className="fs-controls">
              {outcome.error ? (
                <button type="button" className="fs-btn fs-btn-primary" onClick={retry}>Lưu lại</button>
              ) : (
                <button type="button" className="fs-btn fs-btn-primary" onClick={dismiss} disabled={!outcome.saved}>Học tiếp</button>
              )}
              <button type="button" className="fs-btn fs-btn-ghost" onClick={onBack} disabled={!outcome.saved && !outcome.error}>Về sân chơi</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className={shellClass}>
        {topbar}
        <div className="fs-focus fs-setup">
          <SceneStage mode={mode} progress={0} paused />
          <div className="fs-hud">
            <div className="fs-hud-top">
              <div className="fs-label">{copy.ask}</div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Thời gian học">
                {DURATIONS.map((m) => (
                  <button key={m} type="button" className="fs-chip !px-2.5 !py-1 !text-xs !min-h-9 text-center" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} phút</button>
                ))}
                <label className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full border border-[var(--fs-border)] bg-[var(--fs-panel-2)] px-2.5 py-1 text-xs font-bold text-[var(--fs-muted)]">
                  <span>Khác:</span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={minutes}
                    aria-label="Số phút tùy chỉnh"
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) setMinutes(Math.min(180, Math.max(1, Math.round(val))));
                    }}
                    className="w-8 bg-transparent text-center font-extrabold text-[var(--fs-text)] focus:outline-none"
                  />
                  <span>p</span>
                </label>
              </div>

              <label className="fs-label" htmlFor={`label-${mode}`}>Việc đang học</label>
              <input id={`label-${mode}`} className="fs-input" value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} placeholder={copy.prompt} />

              {mode === 'free' && (
                <>
                  <label className="fs-label" htmlFor="free-yt-input">Link YouTube bài giảng / nhạc học (tùy chọn)</label>
                  <input
                    id="free-yt-input"
                    className="fs-input"
                    value={ytInput}
                    onChange={(e) => applyCustomYt(e.target.value)}
                    placeholder="Dán link YouTube (https://youtube.com/watch?v=...)"
                  />
                  {ytError && <p className="text-xs font-medium text-amber-300">{ytError}</p>}
                </>
              )}

              {mode !== 'free' && (
                <PlaceSeatGrid mode={mode} selectedSeat={mySeat} passengers={passengers} onSelect={setSeat} />
              )}

              {mode === 'train' && <div className="fs-label">{STATIONS.length} ga trên đường: {STATIONS.map((s) => s.name).join(' – ')}.</div>}
              {mode === 'flight' && <div className="fs-label">Phiên học chia thành {FLIGHT_STOPS.length - 1} chặng bằng nhau.</div>}
            </div>
            <div className="fs-controls">
              <button
                type="button"
                className="fs-btn fs-btn-primary"
                onClick={() => {
                  saveSeat(window.localStorage, currentOwner(window.localStorage, window.sessionStorage), mySeat);
                  start(minutes, label);
                }}
              >
                {mode === 'free' || !mySeat ? `${copy.start} · ${minutes} phút` : `${copy.start} · ${minutes} phút · Chỗ ${mySeat}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stops = trip && stations && (
    <ol className="fs-stops" style={{ ['--fs-stops' as string]: stations.length }} aria-label={mode === 'train' ? 'Các ga trên tuyến' : 'Các chặng bay'}>
      {stations.map((s, i) => (
        <li key={s.name} className={`fs-stop ${i < trip.reached - 1 ? 'done' : i === trip.reached - 1 ? 'now' : ''}`} aria-current={i === trip.reached - 1 ? 'step' : undefined}>
          <i /><span>{s.name}</span>
        </li>
      ))}
    </ol>
  );

  if (trip && stations) {
    return (
      <div className={shellClass}>
        {topbar}
        <div className="fs-focus fs-running">
          <SceneStage
            mode={mode}
            progress={shownProgress}
            paused={paused}
            showControls
            video={video}
            minutes={duration}
            studied={elapsed / 1000}
            muted={muted}
            ytFailed={ytFailed}
            onYtFailed={onVideoFailed}
            onPlayingChange={followVideo}
          />
          <div className="flex flex-col gap-3">
            <div className="fs-hud">
              <div className="fs-hud-top">
                {mode === 'train' ? <div className="fs-label">{`Tuyến ${stations[0].name} – ${stations[stations.length - 1].name} • Phiên ${duration} phút${run.label ? ` • ${run.label}` : ''}`}</div> : run.label && <div className="fs-label">{run.label}</div>}
                <div className="fs-sub" role="timer" aria-live="off">
                  {paused ? 'Tạm dừng' : <>{mode === 'flight' ? `Chặng ${trip.reached}/${stations.length - 1} • còn ` : 'Còn '}<span className="fs-big">{formatClock(msToNextStation(shownProgress, run.durationMs, stations))}</span>{mode === 'train' ? ` đến ga ${trip.next.name}` : ''}</>}
                </div>
                {stops}
              </div>
              {progressBar}
              {controls}
            </div>
            <div className="fs-hud">
              <PlaceSeatGrid mode={mode} selectedSeat={mySeat} passengers={passengers} readonly compact />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const level =
    mode === 'cafe'
      ? `Mực cà phê: ${pct(shownProgress)}`
      : mode === 'library'
        ? `Ngọn nến còn: ${pct(candleLeft(shownProgress))}`
        : `Tiến độ: ${pct(shownProgress)}`;
  return (
    <div className={shellClass}>
      {topbar}
      <div className="fs-focus fs-running">
        <SceneStage
          mode={mode}
          progress={shownProgress}
          paused={paused}
          showControls
          video={video}
          minutes={duration}
          studied={elapsed / 1000}
          muted={muted}
          ytFailed={ytFailed}
          onYtFailed={onVideoFailed}
          onPlayingChange={followVideo}
          customVideoId={customYtId}
          ytInput={ytInput}
          onYtSubmit={(raw) => {
            setYtFailed(false);
            applyCustomYt(raw);
          }}
          ytError={ytError}
        />
        <div className="flex flex-col gap-3">
          <div className="fs-hud">
            <div className="fs-hud-top">
              <span className="fs-pill warm">Phiên {duration} phút • {level}</span>
              {run.label && <div className="fs-label">{run.label}</div>}
              <div className="fs-label">{paused ? 'Đang tạm dừng' : 'Thời gian còn lại'}</div>
              <div className="fs-big" role="timer" aria-live="off">{formatClock(remaining)}</div>
              <div className="fs-label">
                {mode === 'cafe'
                  ? 'Ly cà phê đầy là hoàn thành phiên học.'
                  : mode === 'library'
                    ? 'Ngọn nến cháy hết khi hoàn thành phiên học đêm.'
                    : 'Dán link YouTube phía trên để học cùng video bạn muốn.'}
              </div>
            </div>
            {progressBar}
            {controls}
          </div>
          {mode !== 'free' && (
            <div className="fs-hud">
              <PlaceSeatGrid mode={mode} selectedSeat={mySeat} passengers={passengers} readonly compact />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
