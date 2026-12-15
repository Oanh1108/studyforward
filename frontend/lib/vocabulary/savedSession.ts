/**
 * A vocabulary session left half way is kept in this browser (the server only keeps its score),
 * so this is the one place that can tell how far it got.
 */
export const vocabSessionKey = (user: { id?: number | string; email?: string } | null | undefined, language: string) =>
  `sf_active_vocab_session_${user?.id || (user?.email ? encodeURIComponent(user.email) : 'guest')}_${language}`;

/** How far the saved session got, or null when there is nothing that can be carried on. */
export function savedProgress(raw: string | null, language: string): { done: number; total: number; savedAt: number } | null {
  try {
    const saved = JSON.parse(raw ?? 'null');
    const total = Array.isArray(saved?.deck) ? saved.deck.length : 0;
    const done = saved?.currentIndex;
    if (saved?.language !== language || !Number.isInteger(done) || done < 0 || done >= total) return null;
    return { done, total, savedAt: Number(saved.timestamp) || Date.now() };
  } catch {
    return null;
  }
}
