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
  userId?: number;
  name: string;
  email: string;
  avatar: string;
}

export interface Overview {
  isAdmin: boolean;
  contacts: Contact[];
  requests: FriendRequest[];
  sentRequests?: number[];
}

export interface RoomQuote {
  id: number;
  name: string;
  text: string;
}

export interface RoomMessage {
  replyTo: RoomQuote | null;
  id: number;
  userId: number;
  name: string;
  avatar: string;
  isAdmin: boolean;
  mine: boolean;
  text: string;
  currentLevel?: string;
  goal?: number;
  streakDays?: number;
  xpPoints?: number;
  file: MessageFileRef | null;
  createdAt: string;
}

export interface ReactionCount {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface RoomPage {
  /** Names of those typing in the room right now. */
  typing: string[];
  pinned: RoomMessage | null;
  messages: RoomMessage[];
  /** The answers to every line from `reactionsFrom` on, by message id. */
  reactions: Record<number, ReactionCount[]>;
  reactionsFrom: number;
  hasMore: boolean;
}

export interface MessageFileRef {
  id: string;
  name: string;
  mimeType: string;
}

export interface Message {
  replyTo: { id: number; mine: boolean; text: string } | null;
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
  /** The other is typing right now. */
  typing: boolean;
  with: { id: number; name: string; avatar: string; isAdmin: boolean };
  messages: Message[];
  /** The newest of my messages the other has read. */
  readUpTo: number;
  hasMore: boolean;
  /** Not friends: a chat opened from the community, with only a few messages until it is answered. */
  stranger: boolean;
  /** Messages in a row I may still send before they answer; null for friends, where there is no limit. */
  remaining: number | null;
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
  people: (q: string) => call<{ id: number; name: string; avatar: string; isAdmin: boolean }[]>(`/people?q=${encodeURIComponent(q)}`),
  room: (cursor: { before?: number; after?: number; from?: number } = {}) => {
    const query = new URLSearchParams();
    if (cursor.after) query.set('after', String(cursor.after));
    if (cursor.before) query.set('before', String(cursor.before));
    if (cursor.from) query.set('from', String(cursor.from));
    return call<RoomPage>(`/room${query.size ? `?${query}` : ''}`);
  },
  react: (messageId: number, emoji: string) => call(`/room/${messageId}/react`, json('POST', { emoji })),
  say: (message: { text?: string; replyToId?: number; file?: { name: string; mimeType: string; data: string } }) =>
    call<RoomMessage>('/room', json('POST', message)),
  typingInRoom: () => call('/room/typing', json('POST')),
  typingInThread: (userId: number) => call(`/threads/${userId}/typing`, json('POST')),
  pin: (text: string) => call<RoomMessage>('/admin/room/pin', json('POST', { text })),
  unpin: () => call('/admin/room/pin', json('DELETE')),
  removeRoomMessage: (id: number) => call(`/admin/room/${id}`, json('DELETE')),
  counts: () => call<{ unread: number; requests: number }>('/counts'),
  requestFriend: (email: string) => call<{ message: string }>('/friends', json('POST', { email })),
  befriend: (userId: number) => call<{ message: string }>(`/friends/${userId}`, json('POST')),
  accept: (id: number) => call(`/requests/${id}/accept`, json('POST')),
  decline: (id: number) => call(`/requests/${id}`, json('DELETE')),
  unfriend: (userId: number) => call(`/friends/${userId}`, json('DELETE')),
  thread: (userId: number, cursor: { before?: number; after?: number } = {}) =>
    call<Thread>(`/threads/${userId}${cursor.after ? `?after=${cursor.after}` : cursor.before ? `?before=${cursor.before}` : ''}`),
  send: (userId: number, message: { text?: string; replyToId?: number; file?: { name: string; mimeType: string; data: string } }) =>
    call<Message>(`/threads/${userId}`, json('POST', message)),
  file: (id: string) => call<{ name: string; mimeType: string; data: string }>(`/files/${id}`),
  report: (messageId: number) => call(`/messages/${messageId}/report`, json('POST')),
  reports: () => call<Report[]>('/admin/reports'),
  dismissReport: (messageId: number) => call(`/admin/reports/${messageId}`, json('DELETE')),
  announce: (text: string) => call<{ sent: number }>('/admin/announcements', json('POST', { text })),
};
