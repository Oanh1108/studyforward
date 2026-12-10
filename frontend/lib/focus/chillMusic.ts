/**
 * Background chill music for focus sessions: built-in Web Audio lo-fi synths plus per-user custom tracks
 * (direct audio URLs, YouTube links, or local audio files kept in IndexedDB). Every user can select, add,
 * edit, and delete tracks on their own device.
 */

/** Extracts a YouTube video ID from watch, share, embed, or shorts links. */
function extractYouTubeId(raw: string): string | null {
  const m = raw.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : /^[a-zA-Z0-9_-]{11}$/.test(raw) ? raw : null;
}

export type SynthPreset = 'lofi' | 'piano' | 'pad';
export type ChillTrackKind = 'synth' | 'url' | 'youtube' | 'file';

export interface ChillTrack {
  id: string;
  name: string;
  kind: ChillTrackKind;
  /** Synth preset name, audio URL, YouTube video ID, or IndexedDB blob key. */
  src: string;
  builtin?: boolean;
}

export const DEFAULT_CHILL_TRACKS: ChillTrack[] = [
  { id: 'builtin-yt-1am', name: '1 A.M Study Session · Lofi Girl', kind: 'youtube', src: 'lTRiuFIWV54', builtin: true },
  { id: 'builtin-yt-2am', name: '2 A.M Study Session · Lofi Girl', kind: 'youtube', src: 'wAPCSnAhhC8', builtin: true },
  { id: 'builtin-yt-lofi', name: 'Lofi Hip Hop Radio · Beats to Study', kind: 'youtube', src: '5qap5aO4i9A', builtin: true },
  { id: 'builtin-yt-synthwave', name: 'Synthwave Radio · Chill Beats', kind: 'youtube', src: '4xDzrJKXOOY', builtin: true },
  { id: 'builtin-lofi', name: 'Lo-fi Midnight (Offline)', kind: 'synth', src: 'lofi', builtin: true },
  { id: 'builtin-pad', name: 'Deep Focus Pad (Offline)', kind: 'synth', src: 'pad', builtin: true },
];

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const tracksKey = (owner: string) => `focus:chill-tracks:v2:${owner}`;
const selectedKey = (owner: string) => `focus:chill-selected:v2:${owner}`;
const volumeKey = (owner: string) => `focus:chill-volume:v1:${owner}`;

function isValidTrack(raw: unknown): raw is ChillTrack {
  if (typeof raw !== 'object' || raw === null) return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.name === 'string' &&
    r.name.trim().length > 0 &&
    (r.kind === 'synth' || r.kind === 'url' || r.kind === 'youtube' || r.kind === 'file') &&
    typeof r.src === 'string' &&
    r.src.length > 0
  );
}

export function loadChillTracks(storage: StorageLike, owner: string): ChillTrack[] {
  try {
    const raw = storage.getItem(tracksKey(owner));
    if (raw === null) return [...DEFAULT_CHILL_TRACKS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_CHILL_TRACKS];
    return parsed.filter(isValidTrack);
  } catch {
    return [...DEFAULT_CHILL_TRACKS];
  }
}

export function saveChillTracks(storage: StorageLike, owner: string, tracks: ChillTrack[]): void {
  try {
    storage.setItem(tracksKey(owner), JSON.stringify(tracks));
  } catch {
    // ignore quota errors
  }
}

export function loadSelectedChillId(storage: StorageLike, owner: string, tracks: ChillTrack[]): string {
  try {
    const saved = storage.getItem(selectedKey(owner));
    if (saved && tracks.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore
  }
  return tracks[0]?.id ?? '';
}

export function saveSelectedChillId(storage: StorageLike, owner: string, id: string): void {
  try {
    storage.setItem(selectedKey(owner), id);
  } catch {
    // ignore
  }
}

export function loadChillVolume(storage: StorageLike, owner: string): number {
  try {
    const raw = storage.getItem(volumeKey(owner));
    if (raw === null) return 0.45;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
  } catch {
    // ignore
  }
  return 0.45;
}

export function saveChillVolume(storage: StorageLike, owner: string, volume: number): void {
  try {
    storage.setItem(volumeKey(owner), String(Math.min(1, Math.max(0, volume))));
  } catch {
    // ignore
  }
}

export function parseCustomSource(kind: 'url' | 'youtube', raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (kind === 'youtube') return extractYouTubeId(trimmed);
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  return null;
}

// ---------------------------------------------------------------------------
// IndexedDB storage for user-uploaded local audio files
// ---------------------------------------------------------------------------
const DB_NAME = 'sf_focus_music_db';
const STORE_NAME = 'audio_files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(key: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getAudioBlob(key: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as Blob | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function deleteAudioBlob(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Built-in Web Audio chill synth engine (zero external dependencies)
// ---------------------------------------------------------------------------
export interface ChillEngine {
  setVolume(volume: number): void;
  stop(): void;
}

type AudioCtxCtor = typeof AudioContext;

const LOFI_CHORDS = [
  [293.66, 349.23, 440.0, 523.25], // Dm7
  [246.94, 349.23, 440.0, 523.25], // G9/B
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 277.18, 329.63, 392.0], // A7
];

const PIANO_NOTES = [261.63, 329.63, 392.0, 493.88, 523.25, 440.0, 392.0, 329.63];

const PAD_CHORDS = [
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
  [146.83, 220.0, 261.63, 349.23], // Dm7
  [110.0, 164.81, 196.0, 261.63], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
];

export function startChillSynth(preset: SynthPreset, volume = 0.45): ChillEngine | null {
  try {
    const Ctor: AudioCtxCtor | undefined =
      window.AudioContext || (window as unknown as { webkitAudioContext?: AudioCtxCtor }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = Math.min(Math.max(volume, 0), 1);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = preset === 'pad' ? 680 : preset === 'lofi' ? 980 : 1400;
    filter.connect(master);
    master.connect(ctx.destination);

    let step = 0;
    let closed = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const playNote = (freq: number, at: number, dur: number, type: OscillatorType, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(peak, at + Math.min(0.6, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };

    const schedule = () => {
      if (closed) return;
      const now = ctx.currentTime + 0.05;
      if (preset === 'lofi') {
        const chord = LOFI_CHORDS[step % LOFI_CHORDS.length];
        chord.forEach((f, idx) => playNote(f, now + idx * 0.06, 3.4, 'triangle', 0.065));
        step++;
        timers.push(setTimeout(schedule, 3200));
      } else if (preset === 'piano') {
        const note = PIANO_NOTES[step % PIANO_NOTES.length];
        playNote(note, now, 2.2, 'sine', 0.11);
        if (step % 4 === 0) playNote(note * 0.5, now, 3.2, 'triangle', 0.06);
        step++;
        timers.push(setTimeout(schedule, 1500));
      } else {
        const chord = PAD_CHORDS[step % PAD_CHORDS.length];
        chord.forEach((f) => playNote(f, now, 5.8, 'sine', 0.055));
        step++;
        timers.push(setTimeout(schedule, 4800));
      }
    };

    schedule();

    return {
      setVolume(next) {
        master.gain.setTargetAtTime(Math.min(Math.max(next, 0), 1), ctx.currentTime, 0.08);
      },
      stop() {
        closed = true;
        timers.forEach(clearTimeout);
        ctx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}
