import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';
import type { StoredMarks } from './entertainment/practice.ts';

async function send<T>(videoId: string, method: 'GET' | 'PUT', body?: StoredMarks, keepalive = false): Promise<T> {
  const res = await fetch(`${API_BASE}/api/video-practice/${encodeURIComponent(videoId)}`, {
    method,
    keepalive,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAccessToken() || ''}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error('video practice request failed');
  return res.json() as Promise<T>;
}

export const videoPracticeApi = {
  get: (videoId: string) => send<{ marks: StoredMarks | null }>(videoId, 'GET'),
  /** `keepalive` lets the request outlive a closing page. */
  save: (videoId: string, marks: StoredMarks, keepalive = false) => send<{ success: boolean }>(videoId, 'PUT', marks, keepalive),
};
