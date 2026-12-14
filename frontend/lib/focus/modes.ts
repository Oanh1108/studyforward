/** The places a learner can study in. The flight is the original; the others share the same timer and history. */
export type FocusMode = 'flight' | 'train' | 'cafe' | 'library' | 'free';

export interface ModeInfo {
  id: FocusMode;
  name: string;
  blurb: string;
  /** Shown on the card, e.g. "25–60 phút". */
  suggested: string;
}

export const MODES: ModeInfo[] = [
  { id: 'flight', name: 'Chuyến bay', blurb: 'Ngồi bên cửa sổ máy bay, phiên học chia thành từng chặng ngắn.', suggested: '25–90 phút' },
  { id: 'train', name: 'Tàu hỏa', blurb: 'Ngồi toa tàu Bắc – Nam, mỗi ga đi qua là một chặng học xong.', suggested: '25–60 phút' },
  { id: 'cafe', name: 'Quán cà phê', blurb: 'Một góc quán ấm cùng mưa ngoài cửa sổ, ly cà phê đầy dần theo giờ học.', suggested: '15–45 phút' },
  { id: 'library', name: 'Thư viện đêm', blurb: 'Ngọn nến ngắn dần bên giá sách yên tĩnh, hợp cho những buổi học dài.', suggested: '45–90 phút' },
  { id: 'free', name: 'Tự do', blurb: 'Tự gắn link YouTube bài giảng hoặc không gian yêu thích để tập trung học.', suggested: 'Tùy chọn' },
];

export const MODE_IDS = MODES.map((m) => m.id);
export const isMode = (v: unknown): v is FocusMode => typeof v === 'string' && (MODE_IDS as string[]).includes(v);
export const modeInfo = (id: string): ModeInfo => MODES.find((m) => m.id === id) ?? MODES[0];

/** Minutes the learner can pick for the new places. */
export const DURATIONS = [15, 25, 45, 60, 90] as const;
export const DEFAULT_MINUTES = 25;

// ---------------------------------------------------------------------------------------------------------------
// Train: the North–South line, the stations as milestones of the session
// ---------------------------------------------------------------------------------------------------------------
export interface Station {
  name: string;
  /** Where on the line, 0 (the start) to 1 (the end). */
  at: number;
}

export const STATIONS: Station[] = [
  { name: 'Hà Nội', at: 0 },
  { name: 'Vinh', at: 0.22 },
  { name: 'Huế', at: 0.42 },
  { name: 'Đà Nẵng', at: 0.55 },
  { name: 'Nha Trang', at: 0.8 },
  { name: 'Sài Gòn', at: 1 },
];

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export interface TrainPosition {
  /** The station just left, or the one the train stands at. */
  from: Station;
  /** The next station; the last one once the ride is over. */
  next: Station;
  /** How many stations have been reached, the first included. */
  reached: number;
  /** Fraction (0–1) of the way from `from` to `next`. */
  leg: number;
}

/** The flight is laid out the same way as the train, as five equal legs; each point is where a leg ends. */
export const FLIGHT_STOPS: Station[] = [
  { name: 'Cất cánh', at: 0 },
  { name: 'Chặng 1', at: 0.2 },
  { name: 'Chặng 2', at: 0.4 },
  { name: 'Chặng 3', at: 0.6 },
  { name: 'Chặng 4', at: 0.8 },
  { name: 'Hạ cánh', at: 1 },
];

export function trainPosition(progress: number, stations: Station[] = STATIONS): TrainPosition {
  const p = clamp01(progress);
  let i = 0;
  while (i < stations.length - 2 && p >= stations[i + 1].at) i++;
  const from = stations[i];
  const next = stations[Math.min(i + 1, stations.length - 1)];
  const span = next.at - from.at;
  const reached = stations.filter((s) => p >= s.at).length;
  return { from, next, reached, leg: span > 0 ? clamp01((p - from.at) / span) : 1 };
}

/** Milliseconds until the train (or the plane) reaches its next stop. */
export function msToNextStation(progress: number, durationMs: number, stations: Station[] = STATIONS): number {
  const p = clamp01(progress);
  const { next } = trainPosition(p, stations);
  return Math.max(0, Math.round((next.at - p) * durationMs));
}

// ---------------------------------------------------------------------------------------------------------------
// Café and library: how full the cup is, how much of the candle is left
// ---------------------------------------------------------------------------------------------------------------
/** The cup is never shown empty, so a started session already has some coffee in it. */
export const cupLevel = (progress: number) => 0.06 + 0.94 * clamp01(progress);

/** The candle burns down to a stub. */
export const candleLeft = (progress: number) => 1 - 0.85 * clamp01(progress);

/** The two place names kept in the logbook for a session: where it began and where it got to. */
export function placesFor(mode: FocusMode, progress: number, label: string): { departure: string; destination: string } {
  const what = label.trim();
  if (mode === 'cafe') return { departure: 'Quán cà phê', destination: what || 'Ly cà phê' };
  if (mode === 'library') return { departure: 'Thư viện đêm', destination: what || 'Buổi học đêm' };
  if (mode === 'free') return { departure: 'Học tự do', destination: what || 'Phiên tự do' };
  // train and flight: the line's first stop, and the last one reached
  const stations = mode === 'train' ? STATIONS : FLIGHT_STOPS;
  const p = clamp01(progress);
  const reached = stations.filter((st) => st.at <= p).at(-1) ?? stations[0];
  return { departure: stations[0].name, destination: reached.name };
}
