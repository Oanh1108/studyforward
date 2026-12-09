const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');

export type Period = 'week' | 'month' | 'all';

export interface Standing {
  rank: number;
  name: string;
  avatar: string;
  xp: number;
  minutes: number;
  streak: number;
  isMe: boolean;
}

export interface Leaderboard {
  period: Period;
  endsOn: string | null;
  players: number;
  top: Standing[];
  me: { rank: number | null; xp: number; next: { name: string; xp: number } | null; hidden: boolean; ranked: boolean };
}

async function send<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  const res = await fetch(`${API_BASE}/api/users${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Không tải được bảng xếp hạng.');
  return res.json() as Promise<T>;
}

export const leaderboardApi = {
  get: (period: Period) => send<Leaderboard>(`/leaderboard?period=${period}`),
  setHidden: (hidden: boolean) => send<{ hidden: boolean }>('/me/leaderboard', 'PUT', { hidden }),
};

/** Whole days left including today, from a YYYY-MM-DD end date, by the calendar in Vietnam. */
export function daysLeft(endsOn: string, now = Date.now()): number {
  const today = new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
  return Math.max(1, Math.round((Date.parse(endsOn) - Date.parse(today)) / 86400000) + 1);
}
