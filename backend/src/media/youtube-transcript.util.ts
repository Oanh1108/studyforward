/** One piece of captions as YouTube cuts them. Times are in milliseconds. */
export interface RawTranscriptItem {
  text: string;
  offset: number;
  duration: number;
}

/** One spoken word and the second it starts. Automatic captions carry these; they are far more exact than the line times. */
export type TimedWord = [start: number, text: string];

export interface TranscriptSegment {
  startTime: number;
  endTime: number;
  text: string;
  words?: TimedWord[];
}

/**
 * The youtube-transcript library reports milliseconds for YouTube's current caption format but seconds for the older
 * one, without saying which. A caption line lasts a few seconds, so a typical duration under 100 can only be seconds.
 */
export function toMilliseconds(items: RawTranscriptItem[]): RawTranscriptItem[] {
  const durations = items.map((item) => item.duration).sort((a, b) => a - b);
  if (!(durations[Math.floor(durations.length / 2)] < 100)) return items;
  return items.map((item) => ({ ...item, offset: Math.round(item.offset * 1000), duration: Math.round(item.duration * 1000) }));
}

/** Sound cues and credits are part of many caption files, but nobody can write them down from listening.
 * Music notes go but the words between them stay: that is how song lyrics are written. */
const SOUND_CUES = /\[[^\]]*\]|\((?:laughs?|laughter|applause|cheers?(?: and applause)?|music|sighs?|video)\)|[♪♫]/gi;
const CREDITS = /^\s*(?:(?:translator|transcriber|reviewer):[^\n]*(?:\n|$)\s*)+/i;

export function cleanCaptions(items: RawTranscriptItem[]): RawTranscriptItem[] {
  return items
    .map((item) => ({ ...item, text: item.text.replace(CREDITS, '').replace(SOUND_CUES, ' ').replace(/\s+/g, ' ').trim() }))
    .filter((item) => item.text);
}

/** Joins YouTube's short caption pieces into sentence-like practice segments (seconds). */
export function groupIntoSegments(items: RawTranscriptItem[]): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  let current: TranscriptSegment = { startTime: 0, endTime: 0, text: '' };

  for (const item of items) {
    if (!current.text) {
      current.startTime = item.offset / 1000;
      current.text = item.text;
    } else {
      current.text += ' ' + item.text;
    }
    current.endTime = (item.offset + item.duration) / 1000;

    // A segment ends after 5 seconds or at sentence-ending punctuation
    const duration = current.endTime - current.startTime;
    if (duration > 5 || /[.!?]$/.test(current.text)) {
      segments.push({ ...current });
      current = { startTime: 0, endTime: 0, text: '' };
    }
  }
  if (current.text) segments.push(current);
  return segments;
}

const decode = (text: string) =>
  text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');

/**
 * Reads each word's start time out of YouTube's `srv3` caption file (`<p t="ms"><s t="offset">word</s>…`).
 * Returns nothing for captions without per-word times (written by hand), which have no better time than their lines.
 */
export function parseWordTimes(xml: string): TimedWord[] {
  const seen = new Set<string>();
  const words: TimedWord[] = [];
  let timed = false;
  for (const p of xml.matchAll(/<p\s+t="(\d+)"[^>]*>([\s\S]*?)<\/p>/g)) {
    const lineStart = Number(p[1]);
    const pieces = [...p[2].matchAll(/<s(?:\s+t="(\d+)")?[^>]*>([^<]*)<\/s>/g)];
    const found: [number, string][] = pieces.length
      ? pieces.map((m): [number, string] => [lineStart + Number(m[1] ?? 0), m[2]])
      : decode(p[2].replace(/<[^>]+>/g, '')).trim() ? [[lineStart, p[2].replace(/<[^>]+>/g, '')]] : [];
    if (pieces.length) timed = true;
    for (const [ms, raw] of found) {
      const text = cleanCaptions([{ text: decode(raw), offset: 0, duration: 0 }])[0]?.text;
      const key = ms + '|' + text;
      if (!text || seen.has(key)) continue;
      seen.add(key);
      words.push([Math.round(ms) / 1000, text]);
    }
  }
  return timed ? words.sort((a, b) => a[0] - b[0]) : [];
}

/** Hands every word to the segment it starts in, so the words of all segments together are the whole speech once. */
export function attachWords(segments: TranscriptSegment[], words: TimedWord[]): TranscriptSegment[] {
  if (!words.length || !segments.length) return segments;
  const out = segments.map((s) => ({ ...s, words: [] as TimedWord[] }));
  for (const word of words) {
    let at = 0;
    for (let i = 0; i < out.length; i++) if (out[i].startTime <= word[0] + 0.05) at = i;
    out[at].words.push(word);
  }
  return out.map((s) => (s.words.length ? s : { startTime: s.startTime, endTime: s.endTime, text: s.text }));
}

const SUPADATA_URL = 'https://api.supadata.ai/v1/transcript';
const POLL_MS = 1000;
const POLL_LIMIT = 20;

type FetchFn = typeof fetch;

/**
 * Fallback for when YouTube refuses our server's address: asks Supadata (a transcript API whose requests come from
 * elsewhere) for the video's existing captions ("native" mode, which does not generate speech-to-text).
 * Returns null when the video has no captions there either.
 */
export async function fetchViaSupadata(videoId: string, apiKey: string, fetchFn: FetchFn = fetch): Promise<RawTranscriptItem[] | null> {
  const query = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${videoId}`, lang: 'en', text: 'false', mode: 'native' });
  const headers = { 'x-api-key': apiKey };

  let res = await fetchFn(`${SUPADATA_URL}?${query}`, { headers });
  if (res.status === 206) return null; // no captions available
  if (!res.ok && res.status !== 202) throw new Error(`Supadata answered ${res.status}`);

  let body: any = await res.json();
  // Long videos are processed as a job: poll until it finishes
  if (res.status === 202 && body?.jobId) {
    for (let i = 0; i < POLL_LIMIT; i++) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      res = await fetchFn(`${SUPADATA_URL}/${encodeURIComponent(body.jobId)}`, { headers });
      if (!res.ok) throw new Error(`Supadata job answered ${res.status}`);
      body = await res.json();
      if (body?.status === 'failed') throw new Error('Supadata job failed');
      if (body?.status === 'completed') break;
    }
    if (body?.status !== 'completed') throw new Error('Supadata job did not finish in time');
  }

  const content = body?.content;
  if (!Array.isArray(content) || content.length === 0) return null;
  return content
    .filter((c: any) => c && typeof c.text === 'string' && c.text.trim())
    .map((c: any) => ({ text: c.text, offset: Number(c.offset) || 0, duration: Number(c.duration) || 0 }));
}
