"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Users, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_MINUTES, DURATIONS, STATIONS, candleLeft, msToNextStation, trainPosition, type FocusMode } from '@/lib/focus/modes';
import { formatClock } from '@/lib/focus/timer';
import { focusApi, type CabinPassenger } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';
import { endSecondsFor, nextVideo, videosAbout, videosFor, withWatched, type SceneVideo } from '@/lib/focus/sceneVideos';
import { useFocusRun } from './useFocusRun';
import './focus-scenes.css';

type PlaceMode = Exclude<FocusMode, 'flight'>;

const SCENE_IMAGES: Record<PlaceMode, string> = {
  train: '/images/focus/train.jpg',
  cafe: '/images/focus/cafe.jpg',
  library: '/images/focus/library.jpg',
  free: '/images/focus/free.jpg',
};

const PLACE_SEATS: Record<PlaceMode, string[]> = {
  train: ['T1A', 'T1B', 'T1C', 'T1D', 'T2A', 'T2B', 'T2C', 'T2D', 'T3A', 'T3B', 'T3C', 'T3D'],
  cafe: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08'],
  library: ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10'],
  free: ['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08'],
};

const COPY: Record<PlaceMode, { title: string; sound: string; start: string; ask: string; prompt: string; doneBlurb: string; seatTitle: string }> = {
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
  mode: PlaceMode;
  selectedSeat: string;
  passengers: CabinPassenger[];
  onSelect?: (seat: string) => void;
  readonly?: boolean;
  compact?: boolean;
}) {
  const seats = PLACE_SEATS[mode];
  const bySeat = new Map(passengers.map((p) => [p.seat.toUpperCase(), p]));

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fs-muted)]">
        <span>{COPY[mode].seatTitle}</span>
        <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
          <Users className="h-3.5 w-3.5" aria-hidden="true" /> {passengers.length} người đang học
        </span>
      </div>
      <div className={compact ? 'grid grid-cols-4 gap-1.5' : 'grid grid-cols-4 gap-2 sm:grid-cols-6'}>
        {seats.map((code) => {
          const occ = bySeat.get(code);
          const isMe = code === selectedSeat || Boolean(occ?.isMe);
          const taken = Boolean(occ && !occ.isMe && code !== selectedSeat);
          const disabled = readonly || taken;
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
              className={`relative flex ${compact ? 'h-9' : 'h-11'} flex-col items-center justify-center rounded-xl border text-[11px] font-extrabold transition-all ${
                isMe
                  ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                  : taken
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 cursor-not-allowed'
                    : 'border-[var(--fs-border)] bg-[var(--fs-panel-2)] text-[var(--fs-text)] hover:border-[var(--fs-accent)] cursor-pointer'
              }`}
            >
              {taken && occ ? (
                <>
                  <span className="text-[10px] font-black leading-none">{initialsOf(occ.name)}</span>
                  <span className="mt-0.5 text-[9px] opacity-75">{code}</span>
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400" />
                </>
              ) : (
                <span>{code}</span>
              )}
            </button>
          );
        })}
      </div>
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
  muted = false,
  ytFailed = false,
  onYtFailed,
  customVideoId,
  ytInput,
  onYtSubmit,
  ytError,
}: {
  mode: PlaceMode;
  progress: number;
  paused?: boolean;
  showControls?: boolean;
  /** The ambience video of this session; without one the picture of the place is shown. */
  video?: SceneVideo;
  /** The length of the session: the video stops when it is over. */
  minutes?: number;
  muted?: boolean;
  ytFailed?: boolean;
  onYtFailed?: () => void;
  customVideoId?: string | null;
  ytInput?: string;
  onYtSubmit?: (raw: string) => void;
  ytError?: string | null;
}) {
  const [draftLink, setDraftLink] = useState(ytInput ?? '');
  const ytRef = useRef<YouTubePlayerInstance | null>(null);
  const activeVideoId = mode === 'free' ? (customVideoId ?? null) : video?.id ?? null;
  const endSeconds = mode === 'free' ? undefined : endSecondsFor(video, minutes);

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
    <div className="space-y-2">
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
                if (!paused) p.playVideo();
              }
            }}
            onEnded={() => {
              ytRef.current?.seekTo(0, true);
              ytRef.current?.playVideo();
            }}
            onError={() => onYtFailed?.()}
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
export function PlaceSession({ mode, onBack }: { mode: PlaceMode; onBack: () => void }) {
  const copy = COPY[mode];
  const { ready, run, outcome, paused, progress, remaining, elapsed, start, togglePause, finish, retry, dismiss } = useFocusRun(mode);
  const [minutes, setMinutes] = useState<number>(DEFAULT_MINUTES);
  const [label, setLabel] = useState('');
  const [seat, setSeat] = useState<string>(PLACE_SEATS[mode][0]);
  const [passengers, setPassengers] = useState<CabinPassenger[]>([]);
  const [confirmStop, setConfirmStop] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [ytInput, setYtInput] = useState('');
  const [customYtId, setCustomYtId] = useState<string | null>(null);
  const [ytError, setYtError] = useState<string | null>(null);
  const [videoIdx, setVideoIdx] = useState(0);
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
    if (outcome) {
      void focusApi.leaveCabin();
    }
  }, [outcome]);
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

  // Poll live peers and heartbeat while studying in this space
  useEffect(() => {
    let alive = true;
    const sync = async () => {
      if (running && run) {
        const res = await focusApi.boardCabin({
          mode,
          seat,
          departure: copy.title,
          destination: run.label || copy.title,
          targetMinutes: Math.round(run.durationMs / 60_000),
          startedAt: run.startedAt,
          topic: run.label,
        });
        if (alive && res.passengers.length) setPassengers(res.passengers);
      } else {
        const list = await focusApi.getCabin(mode);
        if (alive) setPassengers(list);
      }
    };
    void sync();
    const timer = setInterval(sync, running ? 30_000 : 20_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [running, run, mode, seat, copy.title]);

  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    const placeName =
      mode === 'train' ? 'Tàu hỏa' : mode === 'cafe' ? 'Quán cà phê' : mode === 'library' ? 'Thư viện đêm' : 'Học tự do';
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

  // the train has no picker: it brings another video each time a session is finished
  const rotates = mode === 'train';
  const videos = videosFor(mode, duration);
  const video = rotates ? nextVideo(videosAbout(mode, duration), watched, brokenIds) : videos[videoIdx];
  const activeVideoId = mode === 'free' ? (customYtId ?? null) : video?.id ?? null;
  // a video that will not play: where there is a picker show the picture, otherwise go on to another video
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

  if (!ready) return <div className="fs-shell" aria-busy="true" style={{ minHeight: 320 }} />;

  const shownProgress = run ? progress : 0;
  const train = mode === 'train' ? trainPosition(shownProgress) : null;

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
        {running && mode !== 'free' && !rotates && !ytFailed && (
          <div className="inline-flex rounded-full border border-[var(--fs-border)] bg-[var(--fs-panel-2)] p-0.5 text-[11px] font-bold">
            {videos.map((v, i) => (
              <button
                key={v.id}
                type="button"
                title={`${v.label} · video dài ${v.minutes} phút, phát đúng ${duration} phút của buổi học`}
                onClick={() => {
                  setYtFailed(false);
                  setVideoIdx(i);
                }}
                className={`rounded-full px-2.5 py-1 cursor-pointer transition-colors ${
                  videoIdx === i ? 'bg-[var(--fs-accent)] text-[var(--fs-ink)]' : 'text-[var(--fs-muted)] hover:text-[var(--fs-text)]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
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
        <div className="fs-focus">
          <SceneStage mode={mode} progress={0} paused />
          <div className="fs-hud">
            <div className="fs-hud-top">
              <div className="fs-label">{copy.ask}</div>
              <div className="fs-chips !gap-1.5" role="group" aria-label="Thời gian học">
                {DURATIONS.map((m) => (
                  <button key={m} type="button" className="fs-chip !px-2.5 !py-1 !text-xs" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} phút</button>
                ))}
                <label className="inline-flex items-center gap-1 rounded-full border border-[var(--fs-border)] bg-[var(--fs-panel-2)] px-2.5 py-1 text-xs font-bold text-[var(--fs-muted)]">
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
                <PlaceSeatGrid mode={mode} selectedSeat={seat} passengers={passengers} onSelect={setSeat} />
              )}

              {mode === 'train' && <div className="fs-label">{STATIONS.length} ga trên đường: {STATIONS.map((s) => s.name).join(' – ')}.</div>}
            </div>
            <div className="fs-controls">
              <button
                type="button"
                className="fs-btn fs-btn-primary"
                onClick={() => {
                  start(minutes, label);
                  void focusApi.boardCabin({
                    mode,
                    seat,
                    departure: copy.title,
                    destination: label.trim() || copy.title,
                    targetMinutes: minutes,
                    startedAt: Date.now(),
                    topic: label.trim(),
                  });
                }}
              >
                {mode === 'free' ? `${copy.start} · ${minutes} phút` : `${copy.start} · ${minutes} phút · Chỗ ${seat}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stops = train && (
    <ol className="fs-stops" style={{ ['--fs-stops' as string]: STATIONS.length }} aria-label="Các ga trên tuyến">
      {STATIONS.map((s, i) => (
        <li key={s.name} className={`fs-stop ${i < train.reached - 1 ? 'done' : i === train.reached - 1 ? 'now' : ''}`} aria-current={i === train.reached - 1 ? 'step' : undefined}>
          <i /><span>{s.name}</span>
        </li>
      ))}
    </ol>
  );

  if (train) {
    return (
      <div className={shellClass}>
        {topbar}
        <div className="fs-focus">
          <SceneStage
            mode={mode}
            progress={shownProgress}
            paused={paused}
            showControls
            video={video}
            minutes={duration}
            muted={muted}
            ytFailed={ytFailed}
            onYtFailed={onVideoFailed}
          />
          <div className="flex flex-col gap-3">
            <div className="fs-hud">
              <div className="fs-hud-top">
                <div className="fs-label">Tuyến Hà Nội – Sài Gòn • Phiên {duration} phút{run.label ? ` • ${run.label}` : ''}</div>
                <div className="fs-sub" role="timer" aria-live="off">
                  {paused ? 'Tạm dừng' : <>Còn <span className="fs-big">{formatClock(msToNextStation(shownProgress, run.durationMs))}</span> đến ga {train.next.name}</>}
                </div>
                {stops}
              </div>
              {progressBar}
              {controls}
            </div>
            <div className="fs-hud">
              <PlaceSeatGrid mode={mode} selectedSeat={seat} passengers={passengers} readonly compact />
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
      <div className="fs-focus">
        <SceneStage
          mode={mode}
          progress={shownProgress}
          paused={paused}
          showControls
          video={video}
          minutes={duration}
          muted={muted}
          ytFailed={ytFailed}
          onYtFailed={onVideoFailed}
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
              <PlaceSeatGrid mode={mode} selectedSeat={seat} passengers={passengers} readonly compact />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
