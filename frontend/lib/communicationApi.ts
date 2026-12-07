import type { Feedback, Suggestion, Word } from './communication/conversation';

export interface ChatResponse {
  reply: string;
  replyVi: string;
  suggestions: Suggestion[];
  vocabulary: Word[];
  feedback?: Feedback;
  goalsDone?: number[];
  xpEarned?: number;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');
/** Long enough for a sleeping server to wake and try a second model. */
const TIMEOUT_MS = 90_000;

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const communicationApi = {
  /** The AI's answer to the conversation so far. Throws an Error whose message can be shown to the learner. */
  async chat(scenarioId: string, messages: { role: 'user' | 'model'; text: string }[]): Promise<ChatResponse> {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/api/communication/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify({ scenarioId, messages }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    }
    if (res.ok) return res.json();
    if (res.status === 401) throw new Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
    const body = await res.json().catch(() => null);
    const message = res.status === 429 || res.status === 503 ? body?.message : null;
    throw new Error(typeof message === 'string' ? message : 'Trợ lý AI chưa trả lời được. Bạn thử lại nhé.');
  },
};
