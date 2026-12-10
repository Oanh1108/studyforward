/** Knowing when a person has finished a sentence, from the microphone level alone (used for the hands-free call with the tutor). */

export interface EndpointOptions {
  /** A level at or above this counts as the person speaking. */
  speechLevel: number;
  /** A level below this counts as quiet (a gap between the two keeps short dips inside a sentence from ending it). */
  silenceLevel: number;
  /** How long it must stay quiet after speech before the sentence is over. */
  silenceMs: number;
  /** Speech shorter than this is a cough or a click, not a sentence. */
  minSpeechMs: number;
  /** Stop anyway after this long, so one very long turn cannot grow without limit. */
  maxMs: number;
}

export const DEFAULT_ENDPOINT: EndpointOptions = { speechLevel: 0.2, silenceLevel: 0.12, silenceMs: 1400, minSpeechMs: 300, maxMs: 30_000 };

export type EndpointDecision = 'wait' | 'stop';

/** Feed it the level every so often with the time; it says `stop` once a sentence has been spoken and then ended. */
export function createEndpointer(opts: EndpointOptions = DEFAULT_ENDPOINT) {
  let startedAt: number | null = null;
  let speechStartedAt: number | null = null;
  let lastLoudAt: number | null = null;

  return {
    update(level: number, now: number): EndpointDecision {
      if (startedAt === null) startedAt = now;
      if (level >= opts.speechLevel) {
        if (speechStartedAt === null) speechStartedAt = now;
        lastLoudAt = now;
      } else if (level >= opts.silenceLevel && lastLoudAt !== null) {
        // a dip that is not quite quiet still belongs to the sentence
        lastLoudAt = now;
      }
      if (now - startedAt >= opts.maxMs && speechStartedAt !== null) return 'stop';
      if (speechStartedAt === null || lastLoudAt === null) return 'wait';
      const spoke = lastLoudAt - speechStartedAt >= opts.minSpeechMs;
      return spoke && now - lastLoudAt >= opts.silenceMs ? 'stop' : 'wait';
    },
    /** Whether any speech has been heard so far. */
    get heardSpeech() {
      return speechStartedAt !== null;
    },
  };
}

/** The reply split into sentences, so a long answer is spoken in pieces (browsers cut a single long utterance off). */
export function speechChunks(text: string, maxLen = 200): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*\s*/g) ?? [];
  const out: string[] = [];
  for (const s of sentences) {
    const piece = s.trim();
    if (!piece) continue;
    const last = out[out.length - 1];
    if (last && last.length + piece.length + 1 <= maxLen) out[out.length - 1] = `${last} ${piece}`;
    else if (piece.length <= maxLen) out.push(piece);
    else for (let i = 0; i < piece.length; i += maxLen) out.push(piece.slice(i, i + maxLen));
  }
  return out;
}
