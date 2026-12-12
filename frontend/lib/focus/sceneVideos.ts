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
    // the train plays a different one after each finished session, so it has many more
    { id: 'XHD0XEuHj5o', label: 'Lofi trên tàu', minutes: 121 },
    { id: 'q8nPaqfRm_c', label: 'Ven sông Gifu', minutes: 123 },
    { id: 'j1kJTKs54qg', label: 'Tàu đêm lofi', minutes: 60 },
    { id: 'EZ66BuJsTm0', label: 'Chuyến đi dài', minutes: 130 },
    { id: 'hI3LfONDKPg', label: 'Chuyến tàu cuối', minutes: 60 },
    { id: 'LF-d7KN0Mxc', label: 'Tàu đêm mưa', minutes: 120 },
    { id: 'kKF5wGR8Luc', label: 'Tiếng tàu ven sông', minutes: 123 },
    { id: 'r_d5rFHsEn0', label: 'Tàu qua núi', minutes: 60 },
    { id: 'UaULtA8avn8', label: 'Pomodoro 50 phút', minutes: 235 },
    { id: 'NF4qYm3U6Q4', label: 'Tàu lên núi tuyết', minutes: 117 },
    { id: '70Yh2BI1AgQ', label: 'Đêm trên đường ray', minutes: 180 },
    { id: 'Cec4Z-Vlf7Q', label: 'Tiếng tàu êm', minutes: 123 },
    { id: 'R7ee0jUEKw0', label: 'Mưa và đường ray', minutes: 120 },
    { id: '9KF4O-C3MG0', label: 'Toa tàu cổ', minutes: 180 },
    { id: 'wwTbqVUzdzA', label: 'Kẹt giữa tuyết', minutes: 94 },
    { id: 'rCVZlb8il3g', label: 'Lofi đêm', minutes: 124 },
    { id: 'P0-ymKmO1vI', label: 'Xuyên Siberia', minutes: 599 },
    { id: 'v0obEffDUGc', label: 'Đường sắt Ấn Độ', minutes: 73 },
    // about 15 minutes
    { id: 'TxEeeQdyefo', label: 'Tàu mưa 15 phút', minutes: 15 },
    { id: 'ZeotaCVajvA', label: 'Tàu mùa thu', minutes: 15 },
    { id: 'haSS8d9T_qU', label: 'Mưa và tiếng tàu', minutes: 15 },
    { id: 'LMcX--1MP-0', label: 'Tàu đêm, chuông báo', minutes: 15 },
    { id: 'cgVC0Il09BY', label: 'Chuyến tàu ấm', minutes: 15 },
    { id: 'i-kzOJuo5mA', label: 'Tiếng ray êm', minutes: 15 },
    { id: 'CZYsDZJShPI', label: 'Tàu mùa đông, jazz', minutes: 20 },
    { id: '2LRIv9EFu3M', label: 'Đêm trên toa', minutes: 20 },
    { id: '_pa0qaGilzs', label: 'Tàu đêm mưa 20 phút', minutes: 20 },
    { id: 'JVUyY8YMc3Y', label: 'Toa tàu yên tĩnh', minutes: 20 },
    // about 25 minutes
    { id: '4tJQ_En9Yz8', label: 'Pomodoro trên tàu', minutes: 26 },
    { id: 'R23cIHHbqAg', label: 'Tàu mưa 25 phút', minutes: 25 },
    { id: 'SVCrEqFfvk0', label: 'Tàu qua hoa anh đào', minutes: 25 },
    { id: 'RDIXKEr-WxU', label: 'Cửa sổ toa tàu', minutes: 25 },
    { id: 'Y6KSFMUlR24', label: 'Tàu rừng cùng ếch', minutes: 25 },
    { id: '3NxQ2SDqbJc', label: 'Đọc sách tàu đêm', minutes: 25 },
    { id: '8Ma9F5fLtAU', label: 'Mưa dọc đường', minutes: 30 },
    { id: 'eOr5XLWZWxA', label: 'Toa ấm ngày mưa', minutes: 30 },
    { id: '77-imlBh3U4', label: 'Tàu và jazz', minutes: 30 },
    { id: 'N7RBKG9ul4A', label: 'Đồng quê qua cửa sổ', minutes: 30 },
    { id: 'UDi-D8fmorQ', label: 'Tàu khuya lofi', minutes: 30 },
    // about 45 minutes
    { id: 'ANXVrtWQYS4', label: 'Học liền 45 phút', minutes: 46 },
    { id: 'Dqm2rMhHw8A', label: 'Shinkansen', minutes: 45 },
    { id: 'BbxxMZJUUfk', label: 'Gdańsk đi Wrocław', minutes: 47 },
    { id: 'XowzqKHku4U', label: 'Warsaw đi Gdańsk', minutes: 47 },
    { id: 'C5SpUOEMkKE', label: 'Mưa và tàu 45 phút', minutes: 45 },
    { id: '_u3shc8NZck', label: 'Tàu đêm có nhạc', minutes: 45 },
    { id: 'XyKgk137IDU', label: 'Toa tàu cùng Kapi', minutes: 45 },
    { id: 'GxvB1TR3fOk', label: 'Jazz trên tàu', minutes: 50 },
    // about an hour
    { id: 'Tb_5k3NA2iY', label: 'Tàu đêm một giờ', minutes: 60 },
    { id: 'U6bn7eAnvAI', label: 'Mưa, ray và piano', minutes: 60 },
    { id: 'XGtMnor1uSQ', label: 'Tàu kiểu Ghibli', minutes: 60 },
    { id: 'naW3JWN8oG8', label: 'Cửa sổ đêm', minutes: 60 },
    { id: 'e3BpL27p_Iw', label: 'Miền quê yên bình', minutes: 61 },
    // about an hour and a half
    { id: 'gck12vQHGtA', label: 'Mưa và tàu 90 phút', minutes: 90 },
    { id: 'dSm2vjKH9BQ', label: 'Chiều mưa trên tàu', minutes: 90 },
    { id: 'JslRBKZeJWQ', label: 'Toa đêm ấm', minutes: 105 },
    { id: 'PE3Rgo3QG9s', label: 'Pomodoro 30/5 trên tàu', minutes: 105 },
    { id: '2WcyJEgU_74', label: 'Tiếng tàu, có giờ nghỉ', minutes: 100 },
    { id: 'wuuFSnHylQA', label: 'Đêm Tokyo mưa', minutes: 89 },
    { id: 'PB35RKo_X-4', label: 'Tokyo hoài niệm', minutes: 89 },
    { id: 'kHKo-un6Xtk', label: 'Tàu qua dãy Alps', minutes: 90 },
    { id: 'JuT1qIPCELM', label: 'Tokyo ngày bão', minutes: 89 },
    { id: '4_hpbq2d0aQ', label: 'Xuyên châu Âu', minutes: 91 },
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
 * Every video for a place that really lasts at least `minutes`, in catalogue order (the familiar scenes come first), so a
 * 25-minute session is never given a video that ends after 10. If nothing is long enough (a very long session), the
 * longest ones are offered instead and the player simply runs out before the timer does.
 */
export function fittingVideos(mode: FocusMode, minutes: number): SceneVideo[] {
  if (mode === 'free') return [];
  const all = SCENE_VIDEOS[mode];
  const need = Math.max(1, Math.round(minutes));
  const fits = all.filter((v) => v.minutes >= need);
  if (fits.length === 0) return [...all].sort((a, b) => b.minutes - a.minutes).slice(0, SHOWN);
  return fits;
}

/** The ones the picker shows. */
export const videosFor = (mode: FocusMode, minutes: number): SceneVideo[] => fittingVideos(mode, minutes).slice(0, SHOWN);

/**
 * The videos about as long as the session: none shorter, and at most a few minutes longer (the player stops on time).
 * A length nothing comes close to (3 minutes, 3 hours) gets the shortest of the longer ones.
 */
export function videosAbout(mode: FocusMode, minutes: number): SceneVideo[] {
  const fits = fittingVideos(mode, minutes);
  const close = fits.filter((v) => v.minutes <= minutes + Math.max(5, Math.round(minutes * 0.2)));
  return close.length ? close : [...fits].sort((a, b) => a.minutes - b.minutes).slice(0, SHOWN);
}

/**
 * The video to play now where there is no picker: one not watched yet, otherwise the one watched longest ago.
 * `watched` holds ids, oldest first; `broken` the ones that would not play.
 */
export function nextVideo(list: readonly SceneVideo[], watched: readonly string[], broken: readonly string[] = []): SceneVideo | undefined {
  const playable = list.filter((v) => !broken.includes(v.id));
  return playable.find((v) => !watched.includes(v.id)) ?? [...playable].sort((a, b) => watched.indexOf(a.id) - watched.indexOf(b.id))[0];
}

/** `watched` with `id` moved to the newest end. */
export const withWatched = (watched: readonly string[], id: string): string[] => [...watched.filter((w) => w !== id), id];

/** Seconds into the video where playback must stop so it lasts exactly the session, or undefined for no limit. */
export function endSecondsFor(video: SceneVideo | undefined, minutes: number): number | undefined {
  if (!video) return undefined;
  const wanted = Math.max(1, Math.round(minutes)) * 60;
  return Math.min(wanted, video.minutes * 60);
}
