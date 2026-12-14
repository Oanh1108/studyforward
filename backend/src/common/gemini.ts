/**
 * Calls Gemini's generateContent, moving on to another model when the first one is overloaded or retired.
 * Same shape as fetch(url, init) minus the URL: pass the API key and the request init (method, headers, body).
 */
const MODELS = Array.from(
  new Set([
    process.env.GEMINI_MODEL,
    'gemini-3.1-flash-lite',
    'gemini-3.1-flash-lite-preview',
    'gemini-3-flash-preview',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
  ].filter(Boolean) as string[]),
);
const RETRY_SAME_MODEL = new Set([503]);
// 429 is a quota limit on that model: waiting does not help, another model might.
const NEXT_MODEL = new Set([404, 429, 500, 502, 504]);
const TIMEOUT_MS = 15000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** `totalMs` bounds all attempts together, for calls a person is waiting on. */
export async function geminiFetch(apiKey: string, init: RequestInit, totalMs = Number.POSITIVE_INFINITY): Promise<Response> {
  const deadline = Date.now() + totalMs;
  let lastResponse: Response | undefined;
  let lastError: unknown;

  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left <= 0) break;
      try {
        const res = await fetch(url, { ...init, signal: AbortSignal.timeout(Math.min(TIMEOUT_MS, left)) });
        if (res.ok || !(RETRY_SAME_MODEL.has(res.status) || NEXT_MODEL.has(res.status))) return res;
        lastResponse = res;
        if (!RETRY_SAME_MODEL.has(res.status)) break; // retired or failing: try the next model
        await sleep(500);
      } catch (err) {
        lastError = err;
        break;
      }
    }
  }
  if (lastResponse) return lastResponse;
  throw lastError ?? new Error('Gemini request failed');
}

/**
 * The same model fallback for a reply that arrives piece by piece (server-sent events). The time limit covers only the
 * wait for the first byte: once a model starts answering, the caller's signal is what stops it.
 */
export async function geminiStream(apiKey: string, body: string, signal: AbortSignal, totalMs: number): Promise<Response> {
  const deadline = Date.now() + totalMs;
  let lastResponse: Response | undefined;
  let lastError: unknown;

  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left <= 0 || signal.aborted) break;
    const slow = new AbortController();
    const timer = setTimeout(() => slow.abort(), Math.min(TIMEOUT_MS, left));
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey.trim()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.any([signal, slow.signal]),
      });
      if (res.ok || !(RETRY_SAME_MODEL.has(res.status) || NEXT_MODEL.has(res.status))) return res;
      lastResponse = res;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastResponse) return lastResponse;
  throw lastError ?? new Error('Gemini request failed');
}
