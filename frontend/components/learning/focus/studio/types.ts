import type { FocusMode } from '@/lib/focus/modes';
import { extractYouTubeId } from '@/lib/youtubeUtils';

export interface SpaceDef {
  id: FocusMode;
  name: string;
  hint: string;
  image: string;
  video?: string;
}

export const SPACE_VIDEOS: Record<Exclude<FocusMode, 'free'>, Record<25 | 45 | 90, string>> = {
  library: {
    25: 'Gr7p9dgRVCU', // Thư viện 25 phút
    45: '2Rh5PRHEfJI', // Thư viện 45 phút
    90: 'DokdaTE2PIo', // Thư viện 90 phút
  },
  flight: {
    25: 'BOwh7d0zeZo', // Chuyến bay 25 phút
    45: 'GUKGZSU4cDs', // Chuyến bay 45 phút
    90: '1upWKMlJWVs', // Chuyến bay 90 phút
  },
  train: {
    25: '4tJQ_En9Yz8', // Pomodoro trên tàu 26 phút
    45: 'ANXVrtWQYS4', // Học liền 45 phút
    90: 'gck12vQHGtA', // Mưa và tàu 90 phút
  },
  cafe: {
    25: 'qTfRjn9ZzCI', // Quán cà phê 25 phút
    45: 'QAKGf6yR8wo', // Quán cà phê 45 phút
    90: 'fQRlFYH_6Pw', // Quán cà phê 90 phút
  },
};

export function resolveStudioVideoId(
  spaceId: FocusMode,
  minutes: 25 | 45 | 90,
  customVideoUrl: string,
): string | null {
  if (spaceId === 'free') {
    return extractYouTubeId(customVideoUrl.trim());
  }
  return SPACE_VIDEOS[spaceId][minutes];
}

export const STUDIO_SPACES: SpaceDef[] = [
  { id: 'library', name: 'Thư viện đêm', hint: 'Gợi ý 45–90 phút', image: '/images/focus/library.jpg' },
  { id: 'flight', name: 'Chuyến bay', hint: 'Hợp phiên 25–90 phút', image: '/images/focus/flight.jpg', video: '/videos/focus/flight-cabin.mp4' },
  { id: 'train', name: 'Tàu hỏa', hint: 'Hợp phiên 25–60 phút', image: '/images/focus/train.jpg' },
  { id: 'cafe', name: 'Quán cà phê', hint: 'Hợp phiên 15–45 phút', image: '/images/focus/cafe.jpg' },
  { id: 'free', name: 'Tự do', hint: 'Tự gắn video của bạn', image: '/images/speaking/study.jpg' },
];

export interface TimerPreset {
  id: 'pomodoro' | 'deep' | 'exam';
  label: string;
  minutes: number;
}

export const TIMER_PRESETS: TimerPreset[] = [
  { id: 'pomodoro', label: 'Pomodoro 25p', minutes: 25 },
  { id: 'deep', label: 'Sâu 45p', minutes: 45 },
  { id: 'exam', label: 'Luyện đề 90p', minutes: 90 },
];

export interface QuickTask {
  id: string;
  text: string;
  done: boolean;
}

export interface StudioLogEntry {
  id: string;
  mode: FocusMode;
  minutes: number;
  intention: string;
  createdAt: string;
}

export type SoundChannelId = 'rain' | 'lofi' | 'pages' | 'cafe';

export interface SoundChannel {
  id: SoundChannelId;
  label: string;
  enabled: boolean;
  volume: number;
}

export const DEFAULT_SOUNDS: SoundChannel[] = [
  { id: 'rain', label: 'Mưa rơi', enabled: false, volume: 0.45 },
  { id: 'lofi', label: 'Lofi nhẹ', enabled: false, volume: 0.4 },
  { id: 'pages', label: 'Tiếng lật sách', enabled: false, volume: 0.35 },
  { id: 'cafe', label: 'Quán cà phê', enabled: false, volume: 0.4 },
];

export function formatClockMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
