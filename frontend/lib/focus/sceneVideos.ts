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
    // cut to the length of a session, a few for each choice
    { id: '914scRz2B_s', label: 'Chuyến bay 15 phút 1', minutes: 15 },
    { id: 'AxRQg8qJlRk', label: 'Chuyến bay 15 phút 2', minutes: 15 },
    { id: 'jGbur0Rd8J0', label: 'Chuyến bay 15 phút 3', minutes: 15 },
    { id: 'rWHge_wLY88', label: 'Chuyến bay 15 phút 4', minutes: 15 },
    { id: 'qCPhGOnhckk', label: 'Chuyến bay 15 phút 5', minutes: 15 },
    { id: 'qW5qOHYqtBw', label: 'Chuyến bay 15 phút 6', minutes: 15 },
    { id: 'BOwh7d0zeZo', label: 'Chuyến bay 25 phút 1', minutes: 25 },
    { id: '1lPKNNEUFOs', label: 'Chuyến bay 25 phút 2', minutes: 25 },
    { id: 'ltkBXGDh0wQ', label: 'Chuyến bay 25 phút 3', minutes: 25 },
    { id: 'd-OjiW2B258', label: 'Chuyến bay 25 phút 4', minutes: 25 },
    { id: 'GUKGZSU4cDs', label: 'Chuyến bay 45 phút 1', minutes: 45 },
    { id: 'TJ7OTFYBi64', label: 'Chuyến bay 45 phút 2', minutes: 45 },
    { id: 'WGJZMXfb8wU', label: 'Chuyến bay 45 phút 3', minutes: 45 },
    { id: 'ojYNDm5C-9A', label: 'Chuyến bay 45 phút 4', minutes: 45 },
    { id: 'z2Av_iJX178', label: 'Chuyến bay 45 phút 5', minutes: 45 },
    { id: '2hjtil9iqvw', label: 'Chuyến bay 60 phút 1', minutes: 60 },
    { id: '51suM0G_8Bs', label: 'Chuyến bay 60 phút 2', minutes: 61 },
    { id: '9JKr2Q4iU3s', label: 'Chuyến bay 60 phút 3', minutes: 60 },
    { id: 'Rh8D3UUV7W4', label: 'Chuyến bay 60 phút 4', minutes: 60 },
    { id: '9tGD-LBtxo8', label: 'Chuyến bay 60 phút 5', minutes: 60 },
    { id: 'H27K-F_nFsk', label: 'Chuyến bay 60 phút 6', minutes: 61 },
    { id: '1upWKMlJWVs', label: 'Chuyến bay 90 phút 1', minutes: 90 },
    { id: 'L2FYZhVUSf0', label: 'Chuyến bay 90 phút 2', minutes: 90 },
    { id: 'R2CqJtFwo_E', label: 'Chuyến bay 90 phút 3', minutes: 90 },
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
    { id: '-xl_S2gDnxM', label: 'Tàu đêm Tokyo 90 phút', minutes: 90 },
    { id: '3Nx0TJxZAgo', label: 'Tàu mưa Tokyo 90 phút', minutes: 90 },
    { id: '6AKxLjQK-GU', label: 'Mưa trên cửa sổ tàu', minutes: 90 },
    { id: '6Fg0Nly-89s', label: 'Tàu solarpunk', minutes: 91 },
  ],
  cafe: [
    { id: 'vDlKWF3Qti4', label: 'Quán mưa', minutes: 61 },
    { id: 'NHVgMrfTpB8', label: 'Cửa sổ quán', minutes: 60 },
    { id: 'UAiWVUCEM1I', label: 'Tiếng quán mưa', minutes: 61 },
    { id: 'b3HEW1gTPW8', label: 'Mưa lớn 3 giờ', minutes: 173 },
    { id: 'LRmNqKw6Ly0', label: 'New York', minutes: 181 },
    // cut to the length of a session, a few for each choice
    { id: '8SlfbN2OvgI', label: 'Quán cà phê 15 phút 1', minutes: 15 },
    { id: '2OAxzYYzzVE', label: 'Quán cà phê 15 phút 2', minutes: 15 },
    { id: 'BwSGypdLVQY', label: 'Quán cà phê 15 phút 3', minutes: 15 },
    { id: 'Hk5cSAmC8mQ', label: 'Quán cà phê 15 phút 4', minutes: 15 },
    { id: '2LFfFKb7vXI', label: 'Quán cà phê 15 phút 5', minutes: 15 },
    { id: 'M8QGccY-oxs', label: 'Quán cà phê 15 phút 6', minutes: 15 },
    { id: 'EYx1y5gbUsM', label: 'Quán cà phê 15 phút 7', minutes: 15 },
    { id: 'qTfRjn9ZzCI', label: 'Quán cà phê 25 phút 1', minutes: 25 },
    { id: 'yCVoeOjPn8g', label: 'Quán cà phê 25 phút 2', minutes: 25 },
    { id: 'hscUkvPBhL4', label: 'Quán cà phê 25 phút 3', minutes: 25 },
    { id: '8-3G6pMSSas', label: 'Quán cà phê 25 phút 4', minutes: 25 },
    { id: 'C6U_uzsJVVg', label: 'Quán cà phê 25 phút 5', minutes: 25 },
    { id: '58qj4CTD4gk', label: 'Quán cà phê 25 phút 6', minutes: 25 },
    { id: 'QAKGf6yR8wo', label: 'Quán cà phê 45 phút 1', minutes: 45 },
    { id: 'bWGtMUdhLCs', label: 'Quán cà phê 45 phút 2', minutes: 45 },
    { id: 'hn9lrpPXl8U', label: 'Quán cà phê 45 phút 3', minutes: 45 },
    { id: 'fbgEx7htE4w', label: 'Quán cà phê 45 phút 4', minutes: 45 },
    { id: 'JPHQp8y7lG8', label: 'Quán cà phê 45 phút 5', minutes: 46 },
    { id: 'UUEFsJgr9iA', label: 'Quán cà phê 45 phút 6', minutes: 45 },
    { id: 'eWXr335KJNs', label: 'Quán cà phê 45 phút 7', minutes: 45 },
    { id: 'CpkOq2YLbvo', label: 'Quán cà phê 60 phút 1', minutes: 61 },
    { id: '-ViTFvKZby4', label: 'Quán cà phê 60 phút 2', minutes: 60 },
    { id: 'H9ocyhra-Yk', label: 'Quán cà phê 60 phút 3', minutes: 60 },
    { id: 'KVmxdVv__tc', label: 'Quán cà phê 60 phút 4', minutes: 60 },
    { id: 'ERK0qAt4sgA', label: 'Quán cà phê 60 phút 5', minutes: 60 },
    { id: '74eEx2hBusU', label: 'Quán cà phê 60 phút 6', minutes: 60 },
    { id: 'fQRlFYH_6Pw', label: 'Quán cà phê 90 phút 1', minutes: 91 },
    { id: 'fVjylLJiJxk', label: 'Quán cà phê 90 phút 2', minutes: 90 },
    { id: 'JForCxmujm8', label: 'Quán cà phê 90 phút 3', minutes: 90 },
    { id: 'ba1YMRoXqa4', label: 'Quán cà phê 90 phút 4', minutes: 90 },
    { id: 'QC_RuBNm-RU', label: 'Quán cà phê 90 phút 5', minutes: 90 },
    { id: 'LddjFyuYG0k', label: 'Quán cà phê 90 phút 6', minutes: 90 },
  ],
  library: [
    { id: 'zrKH1lNDg4s', label: 'Thư viện nến', minutes: 60 },
    { id: 'A-YudZ4It1s', label: 'Dark Academia', minutes: 61 },
    { id: 'c20ytQ3BOiA', label: 'Thư viện đêm mưa', minutes: 60 },
    { id: 'Nz4uy4kcvu4', label: 'Thư viện 3 giờ', minutes: 180 },
    // cut to the length of a session, a few for each choice
    { id: '0ZXfye2hAEA', label: 'Thư viện 15 phút 1', minutes: 15 },
    { id: '5p57RLq_XEg', label: 'Thư viện 15 phút 2', minutes: 15 },
    { id: 'LtFbjsrKAPE', label: 'Thư viện 15 phút 3', minutes: 15 },
    { id: 'W-Vocu2y9jo', label: 'Thư viện 15 phút 4', minutes: 15 },
    { id: '_NcvBiyxJRg', label: 'Thư viện 15 phút 5', minutes: 15 },
    { id: 'dlUncddQUNQ', label: 'Thư viện 15 phút 6', minutes: 15 },
    { id: '2Tu_slHIyt8', label: 'Thư viện 25 phút 1', minutes: 25 },
    { id: 'Gr7p9dgRVCU', label: 'Thư viện 25 phút 2', minutes: 25 },
    { id: 'bZ0zkU1OePg', label: 'Thư viện 25 phút 3', minutes: 25 },
    { id: 'lM8obEYJ0Gk', label: 'Thư viện 25 phút 4', minutes: 25 },
    { id: 'w-9h-e6y9VA', label: 'Thư viện 25 phút 5', minutes: 25 },
    { id: 'dsDGEKfai7Y', label: 'Thư viện 25 phút 6', minutes: 25 },
    { id: '2Rh5PRHEfJI', label: 'Thư viện 45 phút 1', minutes: 45 },
    { id: 'NPSbIckPMSk', label: 'Thư viện 45 phút 2', minutes: 45 },
    { id: 'sqADbSRg7eY', label: 'Thư viện 45 phút 3', minutes: 46 },
    { id: 'fdcvljAN7Lk', label: 'Thư viện 45 phút 4', minutes: 45 },
    { id: 'wCJDS__dxSY', label: 'Thư viện 45 phút 5', minutes: 45 },
    { id: 'BIO9FCXqYfk', label: 'Thư viện 45 phút 6', minutes: 45 },
    { id: '6gVwly9sMoQ', label: 'Thư viện 60 phút 1', minutes: 60 },
    { id: 'CdFRcT772a0', label: 'Thư viện 60 phút 2', minutes: 60 },
    { id: 'Jipt5xwYeW8', label: 'Thư viện 60 phút 3', minutes: 60 },
    { id: 'VD1pWOHkQKI', label: 'Thư viện 60 phút 4', minutes: 60 },
    { id: 'Rjfmfac4nQY', label: 'Thư viện 60 phút 5', minutes: 60 },
    { id: 'DokdaTE2PIo', label: 'Thư viện 90 phút 1', minutes: 90 },
    { id: 'G5rkmpxoFkM', label: 'Thư viện 90 phút 2', minutes: 90 },
    { id: '6USkLN-K0mE', label: 'Thư viện 90 phút 3', minutes: 90 },
    { id: '-n7nWYuk_28', label: 'Thư viện 90 phút 4', minutes: 90 },
    { id: '05sW6Y-Zgkk', label: 'Thư viện 90 phút 5', minutes: 90 },
    { id: 'HKsf0ink9to', label: 'Thư viện 90 phút 6', minutes: 90 },
  ],
};

/** The most videos taken when nothing is close to the session's length. */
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

/** The first few that fit. */
export const videosFor = (mode: FocusMode, minutes: number): SceneVideo[] => fittingVideos(mode, minutes).slice(0, SHOWN);

/**
 * The videos as long as the session: none shorter, and at most a minute longer (the player stops on time).
 * A length nothing comes close to (3 minutes, 3 hours) gets the shortest of the longer ones.
 */
export function videosAbout(mode: FocusMode, minutes: number): SceneVideo[] {
  const fits = fittingVideos(mode, minutes);
  const close = fits.filter((v) => v.minutes <= minutes + 1);
  return close.length ? close : [...fits].sort((a, b) => a.minutes - b.minutes).slice(0, SHOWN);
}

/**
 * The video to play now: one not watched yet, drawn by `seed`, otherwise the one watched longest ago.
 * `watched` holds ids, oldest first; `broken` the ones that would not play.
 */
export function nextVideo(list: readonly SceneVideo[], watched: readonly string[], broken: readonly string[] = [], seed = 0): SceneVideo | undefined {
  const playable = list.filter((v) => !broken.includes(v.id));
  const fresh = playable.filter((v) => !watched.includes(v.id));
  return fresh[seed % fresh.length] ?? [...playable].sort((a, b) => watched.indexOf(a.id) - watched.indexOf(b.id))[0];
}

/** `watched` with `id` moved to the newest end. */
export const withWatched = (watched: readonly string[], id: string): string[] => [...watched.filter((w) => w !== id), id];

/** Seconds into the video where playback must stop so it lasts exactly the session, or undefined for no limit. */
export function endSecondsFor(video: SceneVideo | undefined, minutes: number): number | undefined {
  if (!video) return undefined;
  const wanted = Math.max(1, Math.round(minutes)) * 60;
  return Math.min(wanted, video.minutes * 60);
}
