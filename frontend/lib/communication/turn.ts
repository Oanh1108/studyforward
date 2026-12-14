/** Works out from the microphone's level (0 to 1) when a learner who is talking hands-free has finished. */

export interface Turn {
  startedAt: number;
  /** The level of the room without a voice in it; null until there is a reading. */
  floor: number | null;
  /** How many readings had a voice in them: one knock or cough is not a turn. */
  voiced: number;
  lastVoiceAt: number;
}

export type TurnState = 'listening' | 'done' | 'silent';

const QUIETEST_VOICE = 0.08;
const LOUDEST_THRESHOLD = 0.3;
const ENOUGH_VOICED = 3;
const PAUSE_MS = 1500;
const NOTHING_SAID_MS = 15_000;
const LONGEST_MS = 45_000;

export const newTurn = (now: number): Turn => ({ startedAt: now, floor: null, voiced: 0, lastVoiceAt: now });

export function hear(turn: Turn, level: number, now: number): { turn: Turn; state: TurnState } {
  // follows a drop at once and a rise slowly, so a steady noise is learnt and speech is not
  const floor =
    turn.floor === null ? (level > 0 ? Math.min(level, 0.1) : null) : level < turn.floor ? level : turn.floor + (level - turn.floor) * 0.02;
  const threshold = Math.min(LOUDEST_THRESHOLD, Math.max(QUIETEST_VOICE, (floor ?? 0) * 2.5));
  const voice = level > threshold;
  const next = { ...turn, floor, voiced: turn.voiced + (voice ? 1 : 0), lastVoiceAt: voice ? now : turn.lastVoiceAt };
  const spoke = next.voiced >= ENOUGH_VOICED;
  const elapsed = now - turn.startedAt;

  let state: TurnState = 'listening';
  if (spoke && (now - next.lastVoiceAt >= PAUSE_MS || elapsed >= LONGEST_MS)) state = 'done';
  else if (!spoke && elapsed >= NOTHING_SAID_MS) state = 'silent';
  return { turn: next, state };
}
