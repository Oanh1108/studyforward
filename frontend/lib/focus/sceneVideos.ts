import type { FocusMode } from './modes.ts';

/**
 * Real YouTube ambience videos for each place. Every id was opened and checked: it plays inside an embed, is not a
 * live stream, and `minutes` is its real length. Add a new one the same way, never guess a length.
 */
export interface SceneVideo {
  id: string;
  label: string;
  /** Real running time in whole minutes (rounded down), so a session never asks for more than the video has. */
  minutes: number;
}

export const SCENE_VIDEOS: Record<Exclude<FocusMode, 'free'>, readonly SceneVideo[]> = {
  flight: [
    { id: '1aUd91YCKNI', label: 'Học trên máy bay', minutes: 58 },
    { id: 'JLieBjGe5Pc', label: 'Bay đêm', minutes: 180 },
    { id: 'Jz4EW9cpT3w', label: 'Cửa sổ mây', minutes: 480 },
    { id: 'pscJPZJJb5s', label: 'Study with me', minutes: 60 },
    { id: 'dgh-dbWYDOE', label: 'Đêm cabin', minutes: 60 },
    { id: 'j4tj994N_no', label: 'Đêm yên bình', minutes: 55 },
  ],
  train: [
    { id: '0eS3Hj4TqbY', label: 'Đêm mưa', minutes: 60 },
    { id: 'iZyE58-V-b4', label: 'Mưa bên cửa sổ', minutes: 60 },
    { id: 'Mm5SVB0esmI', label: 'Toa tàu Pomodoro', minutes: 121 },
    { id: '13iJvshvukE', label: 'Chiều thu', minutes: 240 },
    { id: 'aRwvWi1MYr0', label: 'Toa giường nằm', minutes: 300 },
  ],
  cafe: [
    { id: 'vDlKWF3Qti4', label: 'Quán mưa', minutes: 61 },
    { id: 'NHVgMrfTpB8', label: 'Cửa sổ quán', minutes: 60 },
    { id: 'UAiWVUCEM1I', label: 'Tiếng quán mưa', minutes: 61 },
    { id: 'b3HEW1gTPW8', label: 'Mưa lớn 3 giờ', minutes: 173 },
    { id: 'LRmNqKw6Ly0', label: 'New York', minutes: 181 },
  ],
  library: [
    { id: 'zrKH1lNDg4s', label: 'Thư viện nến', minutes: 60 },
    { id: 'A-YudZ4It1s', label: 'Dark Academia', minutes: 61 },
    { id: 'c20ytQ3BOiA', label: 'Thư viện đêm mưa', minutes: 60 },
    { id: 'Nz4uy4kcvu4', label: 'Thư viện 3 giờ', minutes: 180 },
  ],
};

/** How many videos the picker offers at once. */
const SHOWN = 6;

/**
 * The videos for a place that really last at least `minutes`, in catalogue order (the familiar scenes come first), so a
 * 25-minute session is never given a video that ends after 10. If nothing is long enough (a very long session), the
 * longest ones are offered instead and the player simply runs out before the timer does.
 */
export function videosFor(mode: FocusMode, minutes: number): SceneVideo[] {
  if (mode === 'free') return [];
  const all = SCENE_VIDEOS[mode];
  const need = Math.max(1, Math.round(minutes));
  const fits = all.filter((v) => v.minutes >= need);
  if (fits.length === 0) return [...all].sort((a, b) => b.minutes - a.minutes).slice(0, SHOWN);
  return fits.slice(0, SHOWN);
}

/** Seconds into the video where playback must stop so it lasts exactly the session, or undefined for no limit. */
export function endSecondsFor(video: SceneVideo | undefined, minutes: number): number | undefined {
  if (!video) return undefined;
  const wanted = Math.max(1, Math.round(minutes)) * 60;
  return Math.min(wanted, video.minutes * 60);
}
