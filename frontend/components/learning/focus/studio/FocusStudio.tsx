"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { focusApi } from '@/lib/focusApi';
import { currentOwner } from '@/lib/dictation/owner';
import { isMode, type FocusMode } from '@/lib/focus/modes';
import { RUN_EVENT } from '@/lib/focus/presence';
import { nextVideo, videosAbout, withWatched } from '@/lib/focus/sceneVideos';
import { streakDays, todayMinutes } from '@/lib/focus/stats';
import { clearRun, isFinished, isPaused, loadRun, pause as pauseRun, remainingMs, resume as resumeRun, saveRun, startRun } from '@/lib/focus/timer';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { toast } from '@/lib/toastStore';
import { useT } from '@/lib/i18n/useT';
import { CameraSelfView } from '../../../presence/CameraSelfView';
import { FloatingTasks } from './FloatingTasks';
import { JournalModal } from './JournalModal';
import { PomodoroCenter } from './PomodoroCenter';
import { SpaceDock } from './SpaceDock';
import { StudioVideoBackdrop } from './StudioVideoBackdrop';
import { TopHud } from './TopHud';
import {
  resolveStudioVideoId,
  STUDIO_SPACES,
  TIMER_PRESETS,
  type QuickTask,
  type StudioLogEntry,
  type TimerPreset,
} from './types';
import { useAmbientMixer } from './useAmbientMixer';

const STORAGE_KEYS = {
  space: 'focusStudio:space',
  tasks: 'focusStudio:tasks',
  journal: 'focusStudio:journal',
  intention: 'focusStudio:intention',
  customVideo: 'focusStudio:customVideo',
  watched: 'focusStudio:watchedVideos',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function FocusStudio({
  dailyGoalMinutes = 25,
  initialSpace,
}: {
  dailyGoalMinutes?: number;
  initialSpace?: FocusMode;
}) {
  const t = useT();
  const [spaceId, setSpaceId] = useState<FocusMode>(initialSpace ?? 'library');
  const [preset, setPreset] = useState<TimerPreset>(TIMER_PRESETS[0]);
  const [secondsLeft, setSecondsLeft] = useState(TIMER_PRESETS[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [videoSynced, setVideoSynced] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoVolume, setVideoVolume] = useState(0.6);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  const [watchedIds, setWatchedIds] = useState<string[]>([]);
  const [pickedVideoId, setPickedVideoId] = useState<string | null>(null);
  const [intention, setIntention] = useState('');
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [tasks, setTasks] = useState<QuickTask[]>([]);
  const [showTasks, setShowTasks] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [journal, setJournal] = useState<StudioLogEntry[]>([]);
  const [apiTodayMin, setApiTodayMin] = useState(0);
  const [apiStreak, setApiStreak] = useState(0);

  const mixer = useAmbientMixer();
  const completedRef = useRef(false);

  // Khôi phục state từ localStorage & tải lịch sử từ backend nếu có
  useEffect(() => {
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    const activeRun = loadRun(window.localStorage, owner);
    const now = Date.now();

    if (activeRun && !isFinished(activeRun, now)) {
      setSpaceId(activeRun.mode);
      window.localStorage.setItem(STORAGE_KEYS.space, activeRun.mode);
      const totalMin = Math.round(activeRun.durationMs / 60_000);
      const matchedPreset = TIMER_PRESETS.find((p) => p.minutes === totalMin);
      if (matchedPreset) setPreset(matchedPreset);
      setSecondsLeft(Math.max(1, Math.ceil(remainingMs(activeRun, now) / 1000)));
      setHasStarted(true);
      const isRunning = !isPaused(activeRun);
      setRunning(isRunning);
      if (isRunning) setVideoSynced(true);
    } else {
      if (activeRun) clearRun(window.localStorage, owner);
      if (initialSpace && isMode(initialSpace)) {
        setSpaceId(initialSpace);
        window.localStorage.setItem(STORAGE_KEYS.space, initialSpace);
      } else {
        const savedSpace = window.localStorage.getItem(STORAGE_KEYS.space);
        if (isMode(savedSpace)) setSpaceId(savedSpace);
      }
    }
    setTasks(readJson<QuickTask[]>(STORAGE_KEYS.tasks, []));
    setJournal(readJson<StudioLogEntry[]>(STORAGE_KEYS.journal, []));
    setWatchedIds(readJson<string[]>(STORAGE_KEYS.watched, []));
    setIntention(window.localStorage.getItem(STORAGE_KEYS.intention) ?? '');
    setCustomVideoUrl(window.localStorage.getItem(STORAGE_KEYS.customVideo) ?? '');

    focusApi
      .getHistory()
      .then((rows) => {
        const now = new Date();
        setApiTodayMin(todayMinutes(rows, now));
        setApiStreak(streakDays(rows, now));
        if (rows.length > 0) {
          const mapped: StudioLogEntry[] = rows.slice(0, 20).map((r) => ({
            id: `api-${r.id}`,
            mode: isMode(r.mode) ? r.mode : 'library',
            minutes: r.actualMinutes,
            intention: '',
            createdAt: r.createdAt,
          }));
          setJournal((prev) => {
            const localOnly = prev.filter((e) => !e.id.startsWith('api-'));
            return [...localOnly, ...mapped].slice(0, 30);
          });
        }
      })
      .catch(() => {});
  }, []);

  const space = STUDIO_SPACES.find((s) => s.id === spaceId) ?? STUDIO_SPACES[0];
  const presetMinutes = (preset.minutes === 45 ? 45 : preset.minutes === 90 ? 90 : 25) as 25 | 45 | 90;

  const pickFreshVideo = useCallback(
    (targetSpace: FocusMode, targetMinutes: 25 | 45 | 90, brokenList: string[] = brokenIds) => {
      if (targetSpace === 'free') {
        const customId = resolveStudioVideoId('free', targetMinutes, customVideoUrl);
        setPickedVideoId(customId);
        return customId;
      }
      const pool = videosAbout(targetSpace, targetMinutes);
      const chosen =
        nextVideo(pool, watchedIds, brokenList, Math.floor(Math.random() * Math.max(1, pool.length)))?.id ??
        resolveStudioVideoId(targetSpace, targetMinutes, customVideoUrl);
      if (chosen) {
        setPickedVideoId(chosen);
        setVideoSynced(false);
        setWatchedIds((prev) => {
          const next = withWatched(prev, chosen);
          writeJson(STORAGE_KEYS.watched, next);
          return next;
        });
      }
      return chosen;
    },
    [brokenIds, customVideoUrl, watchedIds],
  );

  const activeVideoId = hasStarted ? pickedVideoId ?? resolveStudioVideoId(spaceId, presetMinutes, customVideoUrl) : null;
  const showYouTubeVideo = Boolean(activeVideoId && !brokenIds.includes(activeVideoId));

  const recordSession = useCallback(
    (minutes: number, reason: 'timer' | 'quick') => {
      const mins = Math.max(1, Math.round(minutes));
      const entry: StudioLogEntry = {
        id: `local-${Date.now()}`,
        mode: spaceId,
        minutes: mins,
        intention: intention.trim(),
        createdAt: new Date().toISOString(),
      };
      setJournal((prev) => {
        const next = [entry, ...prev].slice(0, 30);
        writeJson(STORAGE_KEYS.journal, next);
        return next;
      });
      setApiTodayMin((m) => m + mins);
      focusApi.createSession({ mode: spaceId, targetMinutes: preset.minutes, actualMinutes: mins }).catch(() => {});
      toast.success(
        reason === 'timer'
          ? t('Hoàn thành phiên {mins} phút tại {name}!', { mins, name: space.name })
          : t('Đã cộng {mins} phút vào mục tiêu ngày!', { mins }),
      );
    },
    [intention, preset.minutes, space.name, spaceId, t],
  );

  // Đếm ngược mỗi giây khi đang chạy (chờ video bắt đầu phát hình nếu đang dùng video nền)
  useEffect(() => {
    if (!running) return;
    if (showYouTubeVideo && !videoSynced) return;
    completedRef.current = false;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setHasStarted(false);
          setVideoSynced(false);
          const owner = currentOwner(window.localStorage, window.sessionStorage);
          clearRun(window.localStorage, owner);
          window.dispatchEvent(new Event(RUN_EVENT));
          if (!completedRef.current) {
            completedRef.current = true;
            recordSession(preset.minutes, 'timer');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [preset.minutes, recordSession, running, showYouTubeVideo, videoSynced]);

  const handleSelectSpace = (nextId: FocusMode) => {
    if (nextId === spaceId) return;
    setSpaceId(nextId);
    window.localStorage.setItem(STORAGE_KEYS.space, nextId);
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    const active = loadRun(window.localStorage, owner);
    if (active) {
      saveRun(window.localStorage, owner, { ...active, mode: nextId });
      window.dispatchEvent(new Event(RUN_EVENT));
    }
    if (hasStarted) pickFreshVideo(nextId, presetMinutes);
    const info = STUDIO_SPACES.find((s) => s.id === nextId);
    if (info) toast.success(t('Đã chuyển sang {name}', { name: info.name }));
  };

  const handleSelectPreset = (next: TimerPreset) => {
    setPreset(next);
    setSecondsLeft(next.minutes * 60);
    const nextMin = (next.minutes === 45 ? 45 : next.minutes === 90 ? 90 : 25) as 25 | 45 | 90;
    if (hasStarted) pickFreshVideo(spaceId, nextMin);
  };

  const handleToggleRun = () => {
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    const now = Date.now();
    setRunning((prev) => {
      const next = !prev;
      if (next) {
        if (secondsLeft <= 0) setSecondsLeft(preset.minutes * 60);
        const existing = loadRun(window.localStorage, owner);
        if (hasStarted && existing) {
          saveRun(window.localStorage, owner, resumeRun({ ...existing, mode: spaceId }, now));
        } else {
          saveRun(window.localStorage, owner, startRun(spaceId, preset.minutes, now, intention));
        }
        window.dispatchEvent(new Event(RUN_EVENT));
        if (!hasStarted) {
          setHasStarted(true);
          pickFreshVideo(spaceId, presetMinutes);
        }
        if (spaceId === 'free' && customVideoUrl.trim() && !extractYouTubeId(customVideoUrl.trim())) {
          toast.error(t('Link YouTube chưa hợp lệ, dùng ảnh nền tĩnh.'));
        } else {
          toast.info(hasStarted ? t('Tiếp tục phiên {label}', { label: preset.label }) : t('Bắt đầu phiên {label} tại {name}', { label: preset.label, name: space.name }));
        }
      } else {
        const existing = loadRun(window.localStorage, owner);
        if (existing) {
          saveRun(window.localStorage, owner, pauseRun(existing, now));
          window.dispatchEvent(new Event(RUN_EVENT));
        }
      }
      return next;
    });
  };

  const handleReset = () => {
    setRunning(false);
    setHasStarted(false);
    setVideoSynced(false);
    setPickedVideoId(null);
    setSecondsLeft(preset.minutes * 60);
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    clearRun(window.localStorage, owner);
    window.dispatchEvent(new Event(RUN_EVENT));
  };

  const handleIntention = (val: string) => {
    setIntention(val);
    window.localStorage.setItem(STORAGE_KEYS.intention, val);
  };

  const handleApplyCustomVideo = (url: string) => {
    if (!url) {
      setCustomVideoUrl('');
      window.localStorage.removeItem(STORAGE_KEYS.customVideo);
      toast.info(t('Đã trở về nền mặc định'));
      return;
    }
    const ytId = extractYouTubeId(url);
    if (!ytId) {
      toast.error(t('Link YouTube chưa hợp lệ.'));
      return;
    }
    setCustomVideoUrl(url);
    if (hasStarted && spaceId === 'free') setPickedVideoId(ytId);
    window.localStorage.setItem(STORAGE_KEYS.customVideo, url);
    toast.success(t('Đã đổi nền video YouTube'));
  };

  const addTask = (text: string) => {
    setTasks((prev) => {
      const next = [...prev, { id: String(Date.now()), text, done: false }];
      writeJson(STORAGE_KEYS.tasks, next);
      return next;
    });
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      writeJson(STORAGE_KEYS.tasks, next);
      return next;
    });
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      writeJson(STORAGE_KEYS.tasks, next);
      return next;
    });
  };

  const localTodayExtra = journal
    .filter((e) => e.id.startsWith('local-') && new Date(e.createdAt).toDateString() === new Date().toDateString())
    .reduce((sum, e) => sum + e.minutes, 0);
  const shownToday = Math.max(apiTodayMin, localTodayExtra);

  return (
    <section
      aria-label={t('Không gian tập trung')}
      className="relative flex h-[calc(100dvh-9rem)] min-h-[28rem] w-full flex-col justify-between overflow-hidden rounded-3xl border border-zinc-200/70 bg-zinc-950 text-white shadow-xl md:h-[calc(100dvh-3.5rem)]"
    >
      {/* Nền không gian: ảnh tĩnh trước khi bắt đầu, fade-in YouTube video khi đang học */}
      <div className="pointer-events-none absolute inset-0">
        {STUDIO_SPACES.map((s) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.id}
            src={s.image}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              s.id === spaceId ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {showYouTubeVideo && activeVideoId && (
          <StudioVideoBackdrop
            key={activeVideoId}
            videoId={activeVideoId}
            running={running}
            muted={videoMuted}
            volume={videoVolume}
            onPlaybackStart={(currentSec) => {
              setVideoSynced(true);
              if (spaceId !== 'free') {
                setSecondsLeft(Math.max(0, preset.minutes * 60 - Math.floor(currentSec)));
              }
            }}
            onError={() => {
              const nextBroken = [...brokenIds, activeVideoId];
              setBrokenIds(nextBroken);
              setVideoSynced(true);
              const fallback = spaceId !== 'free' ? pickFreshVideo(spaceId, presetMinutes, nextBroken) : null;
              if (!fallback) toast.error(t('Video nền không phát được, giữ nguyên ảnh nền tĩnh.'));
            }}
          />
        )}
        {/* Lớp phủ vignette tối ấm giúp chữ luôn nổi rõ, dịu mắt */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/20 to-black/40" />
      </div>

      {/* Tầng 1: Top Floating HUD */}
      <TopHud
        space={space}
        todayMinutes={shownToday}
        goalMinutes={Math.max(1, dailyGoalMinutes)}
        streak={apiStreak}
        taskCount={tasks.filter((t) => !t.done).length}
        showTasks={showTasks}
        onToggleTasks={() => setShowTasks((v) => !v)}
        onOpenJournal={() => setShowJournal(true)}
        channels={mixer.channels}
        activeSounds={mixer.activeCount + (showYouTubeVideo && !videoMuted ? 1 : 0)}
        onToggleSound={mixer.toggleChannel}
        onVolumeSound={mixer.setVolume}
        videoMuted={videoMuted}
        videoVolume={videoVolume}
        onToggleVideoMute={() => setVideoMuted((m) => !m)}
        onVideoVolume={(v) => {
          setVideoVolume(v);
          if (v > 0 && videoMuted) setVideoMuted(false);
        }}
        zenMode={zenMode}
        onToggleZen={() => setZenMode((z) => !z)}
      />

      <CameraSelfView className="absolute bottom-24 right-4 z-20 sm:right-6" />

      {/* Tầng 2: Center Stage + Floating Tasks */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-6 px-4 py-4 md:flex-row lg:gap-10">
        <PomodoroCenter
          presetId={preset.id}
          totalMinutes={preset.minutes}
          secondsLeft={secondsLeft}
          running={running}
          hasStarted={hasStarted}
          zenMode={zenMode}
          intention={intention}
          isFreeSpace={spaceId === 'free'}
          customVideoUrl={customVideoUrl}
          onSelectPreset={handleSelectPreset}
          onToggleRun={handleToggleRun}
          onReset={handleReset}
          onChangeIntention={handleIntention}
          onApplyCustomVideo={handleApplyCustomVideo}
        />

        {showTasks && !zenMode && (
          <div className="w-full md:w-auto md:self-center">
            <FloatingTasks
              tasks={tasks}
              activeGoal={intention}
              onAdd={addTask}
              onToggle={toggleTask}
              onDelete={deleteTask}
              onPin={(text) => {
                handleIntention(text);
                toast.success(t('Đã ghim mục tiêu tập trung'));
              }}
              onClose={() => setShowTasks(false)}
            />
          </div>
        )}
      </main>

      {/* Tầng 3: Bottom Thumbnail Dock */}
      <SpaceDock activeId={spaceId} collapsed={running} hidden={zenMode} onSelect={handleSelectSpace} />

      {/* Modal Nhật ký */}
      {showJournal && <JournalModal entries={journal} onClose={() => setShowJournal(false)} />}
    </section>
  );
}
