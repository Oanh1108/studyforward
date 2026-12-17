"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SOUNDS, type SoundChannel, type SoundChannelId } from './types';

interface AudioNodes {
  gain: GainNode;
  stop: () => void;
}

function createNoiseBuffer(ctx: AudioContext, seconds = 3) {
  const size = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < size; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 2.5;
  }
  return buffer;
}

function startChannelNodes(ctx: AudioContext, id: SoundChannelId, volume: number): AudioNodes {
  const gain = ctx.createGain();
  gain.gain.value = volume * 0.35;
  gain.connect(ctx.destination);

  if (id === 'lofi') {
    const freqs = [220, 277.18, 329.63, 415.3];
    const oscs = freqs.map((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.08;
      osc.connect(filter);
      filter.connect(subGain);
      subGain.connect(gain);
      osc.start();
      return osc;
    });
    return {
      gain,
      stop: () => {
        for (const o of oscs) {
          try { o.stop(); } catch { /* ignore */ }
        }
        gain.disconnect();
      },
    };
  }

  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  if (id === 'rain') {
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.5;
  } else if (id === 'pages') {
    filter.type = 'highpass';
    filter.frequency.value = 1800;
  } else {
    filter.type = 'lowpass';
    filter.frequency.value = 650;
  }

  src.connect(filter);
  filter.connect(gain);
  src.start();

  return {
    gain,
    stop: () => {
      try { src.stop(); } catch { /* ignore */ }
      gain.disconnect();
    },
  };
}

/** Bộ trộn âm thanh nền dùng Web Audio API (hoạt động mượt, không phụ thuộc file MP3 ngoài). */
export function useAmbientMixer() {
  const [channels, setChannels] = useState<SoundChannel[]>(DEFAULT_SOUNDS);
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<Partial<Record<SoundChannelId, AudioNodes>>>({});

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume();
    }
    return ctxRef.current;
  }, []);

  const toggleChannel = useCallback(
    (id: SoundChannelId) => {
      setChannels((prev) =>
        prev.map((ch) => {
          if (ch.id !== id) return ch;
          const nextEnabled = !ch.enabled;
          if (nextEnabled) {
            const ctx = ensureContext();
            nodesRef.current[id]?.stop();
            nodesRef.current[id] = startChannelNodes(ctx, id, ch.volume);
          } else {
            nodesRef.current[id]?.stop();
            delete nodesRef.current[id];
          }
          return { ...ch, enabled: nextEnabled };
        }),
      );
    },
    [ensureContext],
  );

  const setVolume = useCallback(
    (id: SoundChannelId, volume: number) => {
      setChannels((prev) =>
        prev.map((ch) => {
          if (ch.id !== id) return ch;
          const node = nodesRef.current[id];
          if (node) {
            node.gain.gain.value = volume * 0.35;
          } else if (volume > 0 && ch.enabled) {
            const ctx = ensureContext();
            nodesRef.current[id] = startChannelNodes(ctx, id, volume);
          }
          return { ...ch, volume };
        }),
      );
    },
    [ensureContext],
  );

  useEffect(() => {
    const activeNodes = nodesRef.current;
    return () => {
      for (const node of Object.values(activeNodes)) node?.stop();
      if (ctxRef.current) {
        void ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, []);

  const activeCount = channels.filter((c) => c.enabled).length;
  return { channels, activeCount, toggleChannel, setVolume };
}
