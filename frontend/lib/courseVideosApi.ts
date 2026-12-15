import { upload } from '@vercel/blob/client';
import type { CourseVideo, VideoForm } from './courses/videos';
import { toPayload } from './courses/videos';
import { getCourseLanguage, withCourse } from './courseLanguage.ts';

import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';
const UPLOAD_ROUTE = '/api/course-videos/upload';

const token = () => (typeof window === 'undefined' ? '' : getAccessToken() || '');

async function send<T>(path: string, method = 'GET', body?: unknown, keepalive = false): Promise<T> {
  const res = await fetch(`${API_BASE}/api/course-videos${path}`, {
    method,
    keepalive,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return res.json() as Promise<T>;
  const data = await res.json().catch(() => null);
  const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
  throw new Error(typeof message === 'string' ? message : 'Yêu cầu thất bại.');
}

export const courseVideosApi = {
  list: () => send<CourseVideo[]>(withCourse('')),
  create: (form: VideoForm) => send<CourseVideo>('', 'POST', { ...toPayload(form), language: getCourseLanguage() }),
  update: (id: number, form: VideoForm) => send<CourseVideo>(`/${id}`, 'PATCH', toPayload(form)),
  remove: (id: number) => send<{ success: boolean }>(`/${id}`, 'DELETE'),
  setWatched: (id: number, watched: boolean) => send<{ success: boolean }>(`/${id}/watched`, 'POST', { watched }),
  /** Remembers where this account is. `keepalive` lets the request outlive a closing page. */
  saveProgress: (id: number, positionSeconds: number, durationSeconds: number | null, keepalive = false) =>
    send<{ watched: boolean }>(`/${id}/progress`, 'POST', { positionSeconds, ...(durationSeconds ? { durationSeconds } : {}) }, keepalive),
  playlistAccess: (testName: string) => send<{ isPublic: boolean; userIds: number[] }>(`/access?testName=${encodeURIComponent(testName)}`),
  setPlaylistAccess: (testName: string, userId: number, allowed: boolean) => send<{ success: boolean }>('/access', 'PUT', { testName, userId, allowed }),
  /** The same grant (or withdrawal) for several playlists at once; userId 0 is every account. */
  setPlaylistAccessMany: (testNames: string[], userId: number, allowed: boolean) => send<{ success: boolean; count: number }>('/access/bulk', 'PUT', { testNames, userId, allowed }),

  async uploadEnabled(): Promise<boolean> {
    try {
      const res = await fetch(UPLOAD_ROUTE);
      return res.ok && (await res.json()).enabled === true;
    } catch {
      return false;
    }
  },

  /** Sends a cover picture to storage and returns its address. */
  async uploadCover(file: File, color?: number): Promise<string> {
    const ending = file.type.split('/')[1] || 'png';
    // the name tells a drawn cover, and its colour, from a chosen picture (see isAutoCover, colorOfCover)
    const blob = await upload(`course-covers/${color === undefined ? 'bia' : `auto-c${color}`}.${ending}`, file, { access: 'public', handleUploadUrl: UPLOAD_ROUTE, clientPayload: token() });
    return blob.url;
  },

  /** Sends a video file to storage and returns its address. */
  async upload(file: File, onProgress: (percent: number) => void): Promise<string> {
    const safe = file.name.normalize('NFD').replace(/[^\w.-]+/g, '-').slice(-80) || 'video.mp4';
    const blob = await upload(`course-videos/${safe}`, file, {
      access: 'public',
      handleUploadUrl: UPLOAD_ROUTE,
      clientPayload: token(),
      multipart: true,
      onUploadProgress: (p) => onProgress(Math.round(p.percentage)),
    });
    return blob.url;
  },

  /** Frees the storage of an uploaded file. A failure only leaves the file behind. */
  async deleteUpload(url: string): Promise<void> {
    await fetch(`${UPLOAD_ROUTE}?url=${encodeURIComponent(url)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token()}` } }).catch(() => {});
  },
};
