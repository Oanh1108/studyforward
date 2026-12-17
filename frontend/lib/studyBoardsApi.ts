import { API_BASE } from './apiBase.ts';
import { getAccessToken } from './authToken.ts';

/** A failed request, keeping the HTTP status so a page can tell "gone" (404) from "saved elsewhere" (409) from an outage. */
export class BoardApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'BoardApiError';
  }
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function ensureOk(res: Response, message: string) {
  if (!res.ok) throw new BoardApiError(message, res.status);
  return res;
}

export interface StudyBoardFull {
  id: string;
  name: string;
  data: Record<string, unknown> | null;
  version: number;
  updatedAt: string;
}

export const studyBoardsApi = {
  async getBoards() {
    const res = await ensureOk(await fetch(`${API_BASE}/api/study-boards`, { headers: getAuthHeader() }), 'Failed to fetch boards');
    return res.json();
  },

  async getBoard(id: string): Promise<StudyBoardFull> {
    const res = await ensureOk(await fetch(`${API_BASE}/api/study-boards/${id}`, { headers: getAuthHeader() }), 'Failed to fetch board');
    return res.json();
  },

  async createBoard(name: string) {
    const res = await ensureOk(
      await fetch(`${API_BASE}/api/study-boards`, {
        method: 'POST',
        headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }),
      'Failed to create board',
    );
    return res.json();
  },

  /** Saves the drawing. `version` is the one the client last saw; the answer carries the new one. */
  async updateBoardData(id: string, data: unknown, version: number): Promise<{ version: number }> {
    const res = await ensureOk(
      await fetch(`${API_BASE}/api/study-boards/${id}/data`, {
        method: 'PUT',
        headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, version }),
      }),
      'Failed to update board data',
    );
    return res.json();
  },

  /** Stores a picture for a board and answers with the address the drawing keeps. */
  async uploadImage(id: string, picture: Blob): Promise<string> {
    const body = new FormData();
    body.append('file', picture, 'picture');
    const res = await ensureOk(
      await fetch(`${API_BASE}/api/study-boards/${id}/images`, { method: 'POST', headers: getAuthHeader(), body }),
      'Failed to upload picture',
    );
    return (await res.json()).url;
  },

  async renameBoard(id: string, name: string) {
    const res = await ensureOk(
      await fetch(`${API_BASE}/api/study-boards/${id}/name`, {
        method: 'PUT',
        headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }),
      'Failed to rename board',
    );
    return res.json();
  },

  async deleteBoard(id: string) {
    const res = await ensureOk(await fetch(`${API_BASE}/api/study-boards/${id}`, { method: 'DELETE', headers: getAuthHeader() }), 'Failed to delete board');
    return res.text();
  },
};
