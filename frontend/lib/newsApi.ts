import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  author: string;
  date: string;
  topics: string[];
  summary: string;
  image?: string;
  paragraphs: string[];
}

export const newsApi = {
  /** The latest articles from Global Voices. */
  async latest(): Promise<NewsArticle[]> {
    const token = getAccessToken();
    const res = await fetch(`${API_BASE}/api/news`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: 'include' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || 'Chưa lấy được báo. Thử lại sau ít phút.');
    return body.articles ?? [];
  },
};
