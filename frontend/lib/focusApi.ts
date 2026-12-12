import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface FocusSession {
  id: number;
  userId: number;
  /** The place studied in; sessions saved before the places existed have none and are flights. */
  mode?: 'flight' | 'train' | 'cafe' | 'library' | 'free';
  departure: string;
  destination: string;
  targetMinutes: number;
  actualMinutes: number;
  status: 'completed' | 'aborted';
  createdAt: string;
}

export interface CabinPassenger {
  userId: number;
  name: string;
  avatar: string;
  mode?: 'flight' | 'train' | 'cafe' | 'library' | 'free';
  seat: string;
  flightCode: string;
  departure: string;
  destination: string;
  targetMinutes: number;
  startedAt: number;
  topic: string;
  lastPingAt: number;
  isMe?: boolean;
}

export const focusApi = {
  async createSession(data: Partial<FocusSession>): Promise<FocusSession> {
    const res = await fetch(`${API_BASE}/api/focus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to save focus session');
    return res.json();
  },

  async getHistory(): Promise<FocusSession[]> {
    const res = await fetch(`${API_BASE}/api/focus/history`, {
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) throw new Error('Failed to fetch focus history');
    return res.json();
  },

  async getCabin(mode?: 'flight' | 'train' | 'cafe' | 'library' | 'free'): Promise<CabinPassenger[]> {
    const qs = mode ? `?mode=${mode}` : '';
    const res = await fetch(`${API_BASE}/api/focus/cabin${qs}`, {
      headers: { ...getAuthHeader() }
    });
    if (!res.ok) return [];
    return res.json();
  },

  /** Like getCabin, but a failed request throws, so a page can tell an outage from an empty room. */
  async listCabin(): Promise<CabinPassenger[]> {
    const res = await fetch(`${API_BASE}/api/focus/cabin`, { headers: { ...getAuthHeader() } });
    if (!res.ok) throw new Error('cabin unavailable');
    return res.json();
  },

  async boardCabin(data: {
    mode?: 'flight' | 'train' | 'cafe' | 'library' | 'free';
    seat: string;
    flightCode?: string;
    departure: string;
    destination: string;
    targetMinutes: number;
    startedAt: number;
    topic?: string;
  }): Promise<{ ok: boolean; takenBy?: string; passengers: CabinPassenger[] }> {
    const res = await fetch(`${API_BASE}/api/focus/cabin/board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(data)
    });
    if (!res.ok) return { ok: false, passengers: [] };
    return res.json();
  },

  async leaveCabin(): Promise<void> {
    await fetch(`${API_BASE}/api/focus/cabin/leave`, {
      method: 'POST',
      headers: { ...getAuthHeader() }
    }).catch(() => {});
  }
};
