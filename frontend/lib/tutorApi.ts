import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

export interface TutorAttachment {
  id: string;
  name: string;
  mimeType: string;
  /** Only for a file sent from this window. */
  preview?: string;
}

export interface TutorMessage {
  role: 'user' | 'model';
  text: string;
  textVi?: string;
  correction?: string;
  tip?: string;
  /** The grammar pattern behind the correction, with sentences to practise it. */
  structure?: { pattern: string; meaning: string; examples: string[] };
  attachments?: TutorAttachment[];
  stopped?: boolean;
}

export interface TutorSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export type TutorEvent =
  | { type: 'start'; conversation: { id: string; title: string }; messages: TutorMessage[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; messages: TutorMessage[]; xpEarned: number }
  | { type: 'error'; message: string };

export interface TutorRequest {
  conversationId?: string;
  text?: string;
  files?: { name: string; mimeType: string; data: string }[];
  regenerate?: boolean;
  editIndex?: number;
  /** The course the learner is in. */
  language?: string;
}

const headers = (): Record<string, string> => {
  const token = typeof window === 'undefined' ? null : getAccessToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

async function failure(res: Response): Promise<Error> {
  if (res.status === 401) return new Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
  const body = await res.json().catch(() => null);
  const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
  return new Error(res.status < 500 || res.status === 503 ? (message ?? 'Chưa gửi được. Bạn thử lại nhé.') : 'Trợ lý AI chưa trả lời được. Bạn thử lại nhé.');
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}/api/tutor/${path}`, { ...init, headers: headers(), credentials: 'include' });
  if (!res.ok) throw await failure(res);
  return res.json();
}

export const tutorApi = {
  list: () => call<TutorSummary[]>('conversations'),
  get: (id: string) => call<{ id: string; title: string; messages: TutorMessage[] }>(`conversations/${id}`),
  rename: (id: string, title: string) => call<{ id: string; title: string }>(`conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  remove: (id: string) => call<{ success: boolean }>(`conversations/${id}`, { method: 'DELETE' }),
  file: (id: string) => call<{ name: string; mimeType: string; data: string }>(`attachments/${id}`),

  /** Sends one turn and reports the answer as it arrives. Aborting the signal stops the tutor. */
  async chat(request: TutorRequest, signal: AbortSignal, onEvent: (event: TutorEvent) => void): Promise<void> {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/api/tutor/chat`, { method: 'POST', headers: headers(), credentials: 'include', body: JSON.stringify(request), signal });
    } catch (err) {
      if (signal.aborted) throw err;
      throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    }
    if (!res.ok || !res.body) throw await failure(res);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : (lines.pop() ?? '');
      for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as TutorEvent);
      if (done) return;
    }
  },
};
