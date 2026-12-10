"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Headphones, Link2, MonitorPlay, Music, Pencil, Plus, RotateCcw, SlidersHorizontal, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { currentOwner } from '@/lib/dictation/owner';
import {
  DEFAULT_CHILL_TRACKS,
  deleteAudioBlob,
  getAudioBlob,
  loadChillTracks,
  loadChillVolume,
  loadSelectedChillId,
  parseCustomSource,
  saveAudioBlob,
  saveChillTracks,
  saveChillVolume,
  saveSelectedChillId,
  startChillSynth,
  type ChillEngine,
  type ChillTrack,
  type SynthPreset,
} from '@/lib/focus/chillMusic';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const owner = () => currentOwner(window.localStorage, window.sessionStorage);

const KIND_LABEL: Record<ChillTrack['kind'], string> = {
  synth: 'Mặc định',
  youtube: 'YouTube',
  url: 'Link audio',
  file: 'File máy',
};

interface Props {
  /** Stops playback automatically when false (e.g., when a session ends). */
  active?: boolean;
  /** Visual style to blend into either dark PlaceSession or FocusTimerView header. */
  variant?: 'scenes' | 'flight';
}

export function ChillMusicControl({ active = true, variant = 'scenes' }: Props) {
  const [tracks, setTracks] = useState<ChillTrack[]>(DEFAULT_CHILL_TRACKS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_CHILL_TRACKS[0].id);
  const [volume, setVolume] = useState(0.45);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKind, setFormKind] = useState<'youtube' | 'url' | 'file'>('youtube');
  const [formName, setFormName] = useState('');
  const [formSrc, setFormSrc] = useState('');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const synthRef = useRef<ChillEngine | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const ytRef = useRef<YouTubePlayerInstance | null>(null);

  // Hydrate per-user tracks & settings on mount
  useEffect(() => {
    const who = owner();
    const loaded = loadChillTracks(window.localStorage, who);
    setTracks(loaded);
    setSelectedId(loadSelectedChillId(window.localStorage, who, loaded));
    setVolume(loadChillVolume(window.localStorage, who));
  }, []);

  const currentTrack = tracks.find((t) => t.id === selectedId) ?? tracks[0] ?? null;

  const stopAll = useCallback(() => {
    synthRef.current?.stop();
    synthRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    if (ytRef.current?.getPlayerState?.() === 1) {
      ytRef.current.pauseVideo();
    }
  }, []);

  // Cleanup on unmount or when session becomes inactive
  useEffect(() => () => stopAll(), [stopAll]);
  useEffect(() => {
    if (!active && playing) {
      stopAll();
      setPlaying(false);
    }
  }, [active, playing, stopAll]);

  // Sync playback whenever playing or selected track changes
  useEffect(() => {
    stopAll();
    if (!playing || !currentTrack || !active) return;

    let cancelled = false;
    setPlayError(null);

    if (currentTrack.kind === 'synth') {
      const engine = startChillSynth(currentTrack.src as SynthPreset, volume);
      if (!engine) {
        setPlayError('Trình duyệt không hỗ trợ Web Audio.');
        setPlaying(false);
        return;
      }
      synthRef.current = engine;
    } else if (currentTrack.kind === 'url') {
      const audio = audioRef.current;
      if (audio) {
        audio.src = currentTrack.src;
        audio.volume = volume;
        audio.loop = true;
        audio.play().catch(() => {
          if (!cancelled) {
            setPlayError('Không phát được link audio này (link hỏng hoặc bị chặn CORS).');
            setPlaying(false);
          }
        });
      }
    } else if (currentTrack.kind === 'file') {
      getAudioBlob(currentTrack.src)
        .then((blob) => {
          if (cancelled) return;
          if (!blob) {
            setPlayError('Không tìm thấy file nhạc đã lưu trên máy.');
            setPlaying(false);
            return;
          }
          const url = URL.createObjectURL(blob);
          blobUrlRef.current = url;
          const audio = audioRef.current;
          if (audio) {
            audio.src = url;
            audio.volume = volume;
            audio.loop = true;
            audio.play().catch(() => {
              if (!cancelled) {
                setPlayError('Trình duyệt không phát được định dạng file này.');
                setPlaying(false);
              }
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPlayError('Không đọc được file nhạc từ trình duyệt.');
            setPlaying(false);
          }
        });
    }
    // YouTube playback is started in onReady / effect below once player is ready.

    return () => {
      cancelled = true;
    };
    // volume updates are handled separately without restarting the track
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, currentTrack?.id, currentTrack?.kind, currentTrack?.src, active, stopAll]);

  // Live volume updates without restarting track
  useEffect(() => {
    synthRef.current?.setVolume(volume);
    if (audioRef.current) audioRef.current.volume = volume;
    ytRef.current?.setVolume?.(Math.round(volume * 100));
  }, [volume]);

  const updateVolume = (next: number) => {
    const clamped = Math.min(1, Math.max(0, next));
    setVolume(clamped);
    saveChillVolume(window.localStorage, owner(), clamped);
  };

  const selectTrack = (id: string, autoPlay = true) => {
    setSelectedId(id);
    saveSelectedChillId(window.localStorage, owner(), id);
    setPlayError(null);
    if (autoPlay) setPlaying(true);
  };

  const persistTracks = (next: ChillTrack[]) => {
    setTracks(next);
    saveChillTracks(window.localStorage, owner(), next);
  };

  const resetForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormKind('youtube');
    setFormName('');
    setFormSrc('');
    setFormFile(null);
    setFormError(null);
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (track: ChillTrack) => {
    setEditingId(track.id);
    setFormKind(track.kind === 'url' ? 'url' : track.kind === 'file' ? 'file' : 'youtube');
    setFormName(track.name);
    setFormSrc(track.kind === 'youtube' ? `https://youtu.be/${track.src}` : track.kind === 'url' ? track.src : '');
    setFormFile(null);
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = formName.trim();
    if (!cleanName) return setFormError('Hãy nhập tên cho bản nhạc.');

    if (editingId) {
      const existing = tracks.find((t) => t.id === editingId);
      if (!existing) return;

      // Built-in synth or existing file without replacing file: just rename (or replace file if chosen)
      if (existing.kind === 'synth') {
        persistTracks(tracks.map((t) => (t.id === editingId ? { ...t, name: cleanName } : t)));
        return resetForm();
      }
      if (existing.kind === 'file' && !formFile) {
        persistTracks(tracks.map((t) => (t.id === editingId ? { ...t, name: cleanName } : t)));
        return resetForm();
      }
      if (formKind === 'file' && formFile) {
        if (formFile.size > MAX_FILE_BYTES) return setFormError('File quá lớn (tối đa 25 MB).');
        const key = existing.kind === 'file' ? existing.src : `blob-${Date.now()}`;
        await saveAudioBlob(key, formFile);
        persistTracks(tracks.map((t) => (t.id === editingId ? { ...t, name: cleanName, kind: 'file', src: key } : t)));
        return resetForm();
      }
      const parsed = parseCustomSource(formKind === 'url' ? 'url' : 'youtube', formSrc);
      if (!parsed) return setFormError(formKind === 'youtube' ? 'Link YouTube không hợp lệ.' : 'Link audio phải bắt đầu bằng http:// hoặc https://.');
      if (existing.kind === 'file') await deleteAudioBlob(existing.src);
      persistTracks(tracks.map((t) => (t.id === editingId ? { ...t, name: cleanName, kind: formKind, src: parsed } : t)));
      return resetForm();
    }

    // Adding new track
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (formKind === 'file') {
      if (!formFile) return setFormError('Hãy chọn một file nhạc (.mp3, .wav, .m4a...).');
      if (formFile.size > MAX_FILE_BYTES) return setFormError('File quá lớn (tối đa 25 MB).');
      const key = `blob-${id}`;
      await saveAudioBlob(key, formFile);
      const nextTrack: ChillTrack = { id, name: cleanName, kind: 'file', src: key };
      persistTracks([...tracks, nextTrack]);
      selectTrack(id, true);
      return resetForm();
    }

    const parsed = parseCustomSource(formKind, formSrc);
    if (!parsed) return setFormError(formKind === 'youtube' ? 'Link YouTube không hợp lệ.' : 'Link audio phải bắt đầu bằng http:// hoặc https://.');
    const nextTrack: ChillTrack = { id, name: cleanName, kind: formKind, src: parsed };
    persistTracks([...tracks, nextTrack]);
    selectTrack(id, true);
    resetForm();
  };

  const removeTrack = async (track: ChillTrack) => {
    if (track.kind === 'file') await deleteAudioBlob(track.src);
    const next = tracks.filter((t) => t.id !== track.id);
    persistTracks(next);
    if (selectedId === track.id) {
      const fallback = next[0]?.id ?? '';
      setSelectedId(fallback);
      saveSelectedChillId(window.localStorage, owner(), fallback);
      if (!fallback) setPlaying(false);
    }
  };

  const restoreDefaults = () => {
    const existingIds = new Set(tracks.map((t) => t.id));
    const missing = DEFAULT_CHILL_TRACKS.filter((d) => !existingIds.has(d.id));
    if (!missing.length) return;
    const next = [...missing, ...tracks];
    persistTracks(next);
    if (!selectedId && next[0]) selectTrack(next[0].id, false);
  };

  const missingDefaults = DEFAULT_CHILL_TRACKS.some((d) => !tracks.some((t) => t.id === d.id));

  const buttonClass =
    variant === 'flight'
      ? `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
          playing
            ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
            : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white'
        }`
      : `fs-pill ${playing ? 'warm' : ''}`;

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (!currentTrack) return setOpen(true);
            setPlaying((p) => !p);
          }}
          aria-pressed={playing}
          title={currentTrack ? `Nhạc chill: ${currentTrack.name}` : 'Chọn nhạc chill nền'}
          className={buttonClass}
        >
          <Music className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="max-w-36 truncate">
            {playing && currentTrack ? `Nhạc: ${currentTrack.name}` : 'Nhạc chill: Tắt'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Chọn, thêm, sửa hoặc xóa nhạc nền"
          title="Quản lý nhạc chill nền"
          className={variant === 'flight' ? 'inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer' : 'fs-pill'}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Hidden audio & YouTube players for custom tracks */}
      <audio ref={audioRef} className="hidden" />
      {playing && active && currentTrack?.kind === 'youtube' && (
        <div className="pointer-events-none fixed -bottom-10 -left-10 h-1 w-1 opacity-0" aria-hidden="true">
          <YouTubePlayer
            videoId={currentTrack.src}
            onReady={(player) => {
              ytRef.current = player;
              if (player && playing && active) {
                player.setVolume?.(Math.round(volume * 100));
                player.playVideo();
              }
            }}
            onEnded={() => {
              ytRef.current?.seekTo(0, true);
              ytRef.current?.playVideo();
            }}
            onError={() => {
              setPlayError('Video YouTube này không cho phép phát nhúng. Hãy thử link khác.');
              setPlaying(false);
            }}
          />
        </div>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nhạc chill nền"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 text-[var(--text-primary)] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold">Nhạc chill nền</h2>
                    <p className="text-xs text-[var(--text-muted)]">Chọn, thêm, sửa hoặc xóa nhạc nền của riêng bạn</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Volume + Play toggle */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--bg-subtle)] px-4 py-3">
                <button
                  type="button"
                  disabled={!currentTrack}
                  onClick={() => setPlaying((p) => !p)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
                    playing ? 'bg-amber-500 text-slate-950' : 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border)]'
                  }`}
                >
                  {playing ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  {playing ? 'Đang phát' : 'Đang tắt'}
                </button>
                <div className="flex min-w-36 flex-1 items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">Âm lượng</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    aria-label="Âm lượng nhạc nền"
                    onChange={(e) => updateVolume(Number(e.target.value))}
                    className="min-w-0 flex-1 accent-amber-500"
                  />
                  <span className="w-9 text-right text-xs font-bold tabular-nums">{Math.round(volume * 100)}%</span>
                </div>
              </div>

              {playError && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
                  {playError}
                </p>
              )}

              {/* Track list */}
              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {tracks.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
                    Chưa có bài nhạc nào. Bấm &quot;Thêm nhạc&quot; hoặc khôi phục mặc định bên dưới.
                  </p>
                ) : (
                  tracks.map((t) => {
                    const selected = t.id === currentTrack?.id;
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 transition-colors ${
                          selected
                            ? 'border-amber-500/60 bg-amber-500/10'
                            : 'border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectTrack(t.id, true)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${
                              selected ? 'bg-amber-500 text-slate-950' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" /> : <Music className="h-3.5 w-3.5" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold">{t.name}</span>
                            <span className="block text-[11px] text-[var(--text-muted)]">{KIND_LABEL[t.kind]}</span>
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(t)}
                            aria-label={`Sửa ${t.name}`}
                            title="Sửa"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeTrack(t)}
                            aria-label={`Xóa ${t.name}`}
                            title="Xóa"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add / Edit form */}
              {formOpen ? (
                <form onSubmit={(e) => void submitForm(e)} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">{editingId ? 'Sửa bản nhạc' : 'Thêm nhạc chill mới'}</span>
                    <button type="button" onClick={resetForm} className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                      Hủy
                    </button>
                  </div>

                  <input
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    maxLength={80}
                    placeholder="Tên bản nhạc (VD: Lofi mưa nhẹ)"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />

                  {(!editingId || tracks.find((t) => t.id === editingId)?.kind !== 'synth') && (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['youtube', 'YouTube', MonitorPlay],
                            ['url', 'Link Audio', Link2],
                            ['file', 'File từ máy', Upload],
                          ] as const
                        ).map(([k, label, Icon]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              setFormKind(k);
                              setFormError(null);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold cursor-pointer ${
                              formKind === k
                                ? 'bg-amber-500 text-slate-950'
                                : 'border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" /> {label}
                          </button>
                        ))}
                      </div>

                      {formKind === 'file' ? (
                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] px-3 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-amber-500">
                          <Upload className="h-4 w-4" />
                          <span className="truncate">{formFile ? formFile.name : 'Chọn file MP3, WAV, M4A (tối đa 25 MB)'}</span>
                          <input
                            type="file"
                            accept="audio/*"
                            className="sr-only"
                            onChange={(e) => setFormFile(e.target.files?.[0] ?? null)}
                          />
                        </label>
                      ) : (
                        <input
                          value={formSrc}
                          onChange={(e) => setFormSrc(e.target.value)}
                          placeholder={formKind === 'youtube' ? 'Dán link YouTube nhạc chill...' : 'Dán link file audio (https://...mp3)'}
                          className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                        />
                      )}
                    </>
                  )}

                  {formError && <p className="text-xs font-medium text-rose-600 dark:text-rose-300">{formError}</p>}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      {editingId ? 'Lưu thay đổi' : 'Thêm & phát'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddForm}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Thêm nhạc nền
                  </button>
                  {missingDefaults && (
                    <button
                      type="button"
                      onClick={restoreDefaults}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Khôi phục mặc định
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
