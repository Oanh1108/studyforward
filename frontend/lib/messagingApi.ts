import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

export interface Contact {
  id: number;
  name: string;
  avatar: string;
  isAdmin: boolean;
  friend: boolean;
  last: { text: string; at: string; mine: boolean } | null;
  unread: number;
}

export interface FriendRequest {
  id: number;
  name: string;
  email: string;
  avatar: string;
}

export interface Overview {
  isAdmin: boolean;
  contacts: Contact[];
  requests: FriendRequest[];
}

export interface MessageFileRef {
  id: string;
  name: string;
  mimeType: string;
}

export interface Message {
  id: number;
  mine: boolean;
  text: string;
  file: MessageFileRef | null;
  announcement: boolean;
  reported: boolean;
  createdAt: string;
  read: boolean;
}

export interface Thread {
  with: { id: number; name: string; avatar: string; isAdmin: boolean };
  messages: Message[];
  /** The newest of my messages the other has read. */
  readUpTo: number;
  hasMore: boolean;
}

export interface Report {
  id: number;
  text: string;
  file: MessageFileRef | null;
  createdAt: string;
  reportedAt: string;
  sender: { id: number; name: string; email: string };
  recipient: { id: number; name: string; email: string };
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window === 'undefined' ? null : getAccessToken();
  const res = await fetch(`${API_BASE}/api/messaging${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    credentials: 'include',
  });
  if (res.ok) return res.json() as Promise<T>;
  if (res.status === 401) throw new Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
  const body = await res.json().catch(() => null);
  const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
  throw new Error(res.status < 500 && typeof message === 'string' ? message : 'Chưa kết nối được máy chủ. Bạn thử lại nhé.');
}

const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const messagingApi = {
  overview: () => call<Overview>(''),
  counts: () => call<{ unread: number; requests: number }>('/counts'),
  requestFriend: (email: string) => call<{ message: string }>('/friends', json('POST', { email })),
  accept: (id: number) => call(`/requests/${id}/accept`, json('POST')),
  decline: (id: number) => call(`/requests/${id}`, json('DELETE')),
  unfriend: (userId: number) => call(`/friends/${userId}`, json('DELETE')),
  thread: (userId: number, cursor: { before?: number; after?: number } = {}) =>
    call<Thread>(`/threads/${userId}${cursor.after ? `?after=${cursor.after}` : cursor.before ? `?before=${cursor.before}` : ''}`),
  send: (userId: number, message: { text?: string; file?: { name: string; mimeType: string; data: string } }) =>
    call<Message>(`/threads/${userId}`, json('POST', message)),
  file: (id: string) => call<{ name: string; mimeType: string; data: string }>(`/files/${id}`),
  report: (messageId: number) => call(`/messages/${messageId}/report`, json('POST')),
  reports: () => call<Report[]>('/admin/reports'),
  dismissReport: (messageId: number) => call(`/admin/reports/${messageId}`, json('DELETE')),
  announce: (text: string) => call<{ sent: number }>('/admin/announcements', json('POST', { text })),
};
