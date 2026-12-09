import { currentOwner } from '@/lib/dictation/owner';
import { keepSavedLessons, loadSavedLessons, mergeSavedLessons, newestUpdate, type SavedLessonRow } from '@/lib/listening/savedLessons';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface SummaryEvaluation {
  score: number;
  verdict: string;
  coveredPoints: string[];
  missedPoints: string[];
  idealSummary: string;
}

export const mediaApi = {
  /** Only what changed since the copy held in this browser is downloaded (the captions of a lesson are not small). */
  async getUserVideos() {
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    const held = loadSavedLessons<SavedLessonRow>(window.localStorage, owner);
    const since = newestUpdate(held);
    const res = await fetch(`${API_BASE}/api/media/youtube${since ? `?since=${encodeURIComponent(since)}` : ''}`, { headers: getAuthHeader() });
    if (!res.ok) throw new Error('Failed to load videos');
    const body = await res.json();
    // a server that does not know `since` answers with the whole list
    const lessons = Array.isArray(body) ? body : Array.isArray(body?.ids) && Array.isArray(body?.changed) ? mergeSavedLessons(held, body.ids, body.changed) : null;
    if (!lessons) throw new Error('Failed to load videos');
    keepSavedLessons(window.localStorage, owner, lessons);
    return lessons;
  },

  async saveVideoLesson(data: { youtubeVideoId: string; title: string; transcriptData: string; scoreCorrect?: number; scoreTotal?: number }) {
    const res = await fetch(`${API_BASE}/api/media/youtube`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to save video lesson');
    return res.json();
  },

  async fetchTranscript(videoId: string) {
    const res = await fetch(`${API_BASE}/api/media/youtube/fetch-transcript`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify({ videoId }),
    });
    if (!res.ok) {
      // The backend answers { message, code }: surface the readable message, not the raw JSON
      const body = await res.json().catch(() => null);
      throw Object.assign(new Error(body?.message || 'Không lấy được phụ đề tự động.'), { code: body?.code as string | undefined });
    }
    return res.json();
  },

  async deleteVideoLesson(id: number) {
    const res = await fetch(`${API_BASE}/api/media/youtube/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    });
    if (!res.ok) throw new Error('Failed to delete video lesson');
    return res.json();
  },

  async evaluateSummary(data: {
    transcript: string;
    summary: string;
    language: 'vi' | 'en';
    title?: string;
  }): Promise<SummaryEvaluation> {
    // longer than the server's own limit, with room for it to wake up from sleep
    const res = await fetch(`${API_BASE}/api/media/evaluate-summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(90_000),
    }).catch((error) => {
      if (error?.name === 'TimeoutError') throw new Error('Máy chủ trả lời quá lâu. Hãy thử chấm lại.');
      throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(body?.message || 'Chưa chấm điểm tóm tắt được, hãy thử lại.');
    }
    return body;
  },
};
