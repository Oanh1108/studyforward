/** Soft background sound for the places, made in the browser: no audio files to download or license. */
export type AmbientKind = 'train' | 'cafe' | 'library';

export interface Ambient {
  setVolume(volume: number): void;
  stop(): void;
}

type Ctor = typeof AudioContext;

/** Looping noise: brown (deep, like a rumble) or white (bright, like rain). */
function noise(ctx: AudioContext, kind: 'brown' | 'white'): AudioBufferSourceNode {
  const length = 2 * ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'white') {
      data[i] = white * 0.5;
    } else {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

/** A short burst of noise or a tone with a quick fade: a click, a clack or a clink. */
function blip(ctx: AudioContext, out: AudioNode, opts: { at: number; freq: number; seconds: number; gain: number; tone?: boolean }) {
  const osc = opts.tone ? ctx.createOscillator() : null;
  const src = opts.tone ? null : noise(ctx, 'white');
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = opts.freq;
  filter.Q.value = opts.tone ? 8 : 1.4;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, opts.at);
  env.gain.exponentialRampToValueAtTime(opts.gain, opts.at + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.seconds);
  if (osc) {
    osc.type = 'sine';
    osc.frequency.value = opts.freq;
    osc.connect(env);
    osc.start(opts.at);
    osc.stop(opts.at + opts.seconds + 0.05);
  } else if (src) {
    src.connect(filter);
    filter.connect(env);
    src.start(opts.at, Math.random());
    src.stop(opts.at + opts.seconds + 0.05);
  }
  env.connect(out);
}

/**
 * Starts the sound of a place. Call it from a click: browsers keep sound off until the learner has asked for it.
 * Returns null where there is no Web Audio.
 */
export function startAmbient(kind: AmbientKind, volume = 0.6): Ambient | null {
  try {
    const Context: Ctor | undefined = window.AudioContext || (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
    if (!Context) return null;
    const ctx = new Context();
    const master = ctx.createGain();
    master.gain.value = Math.min(Math.max(volume, 0), 1);
    master.connect(ctx.destination);

    const bed = (type: 'brown' | 'white', filterType: BiquadFilterType, freq: number, gain: number) => {
      const source = noise(ctx, type);
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      const level = ctx.createGain();
      level.gain.value = gain;
      source.connect(filter);
      filter.connect(level);
      level.connect(master);
      source.start();
    };

    const timers: ReturnType<typeof setTimeout>[] = [];
    const every = (ms: () => number, act: () => void) => {
      const tick = () => {
        act();
        timers.push(setTimeout(tick, ms()));
      };
      timers.push(setTimeout(tick, ms()));
    };

    if (kind === 'train') {
      bed('brown', 'lowpass', 260, 0.2);
      // the wheels over the rail joints: clack-clack, a pause, clack-clack
      every(() => 1100, () => {
        const t = ctx.currentTime;
        blip(ctx, master, { at: t, freq: 900, seconds: 0.07, gain: 0.16 });
        blip(ctx, master, { at: t + 0.18, freq: 760, seconds: 0.07, gain: 0.13 });
      });
    } else if (kind === 'cafe') {
      bed('brown', 'bandpass', 700, 0.12); // people talking far away
      bed('white', 'highpass', 2400, 0.018); // rain on the window
      every(() => 9000 + Math.random() * 14000, () => {
        // a cup set on its saucer
        const t = ctx.currentTime;
        blip(ctx, master, { at: t, freq: 2300, seconds: 0.35, gain: 0.05, tone: true });
        blip(ctx, master, { at: t + 0.06, freq: 3100, seconds: 0.25, gain: 0.03, tone: true });
      });
    } else {
      bed('brown', 'lowpass', 180, 0.1);
      let tock = false;
      every(() => 1000, () => {
        tock = !tock;
        blip(ctx, master, { at: ctx.currentTime, freq: tock ? 2600 : 2100, seconds: 0.018, gain: 0.07 });
      });
    }

    // some browsers start the context suspended until a gesture; the click that asked for the sound is one
    void ctx.resume?.();

    return {
      setVolume(v: number) {
        master.gain.setTargetAtTime(Math.min(Math.max(v, 0), 1), ctx.currentTime, 0.05);
      },
      stop() {
        timers.forEach(clearTimeout);
        void ctx.close().catch(() => undefined);
      },
    };
  } catch {
    return null;
  }
}
