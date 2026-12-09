const API_BASE = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://studyforward.onrender.com' : 'http://localhost:3002')).replace(/\/+$/, '');
const CACHE = 'note-audio';

/** Where a list's file is kept in the browser, so listening again costs nothing. */
const cacheKey = (words: string[]) => `/note-audio/${encodeURIComponent(words.join('|').toLowerCase()).slice(0, 1500)}`;

async function cached(words: string[]): Promise<Blob | null> {
  try {
    const hit = await (await caches.open(CACHE)).match(cacheKey(words));
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

/** The WAV file reading these words: from this device when it was made before, otherwise from the server. */
export async function noteAudio(words: string[]): Promise<Blob> {
  const kept = await cached(words);
  if (kept) return kept;
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  const res = await fetch(`${API_BASE}/api/notes/audio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ words }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || typeof data?.audio !== 'string') throw new Error(typeof data?.message === 'string' ? data.message : 'Chưa tạo được file âm thanh.');
  const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'audio/wav' });
  try {
    await (await caches.open(CACHE)).put(cacheKey(words), new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }));
  } catch {
    // no room or private browsing: it will be made again next time
  }
  return blob;
}
