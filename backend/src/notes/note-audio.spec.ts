import { describe, expect, it, vi } from 'vitest';
import { cleanItems, readAloud, toWav } from './note-audio.js';

describe('cleanItems', () => {
  it('keeps English words once and drops the rest', () => {
    expect(cleanItems(['Schedule', 'schedule', ' quarterly  report ', 'lịch trình', 5, 'x'.repeat(200)])).toEqual(['schedule', 'quarterly report']);
  });
  it('refuses an empty or oversized list', () => {
    expect(() => cleanItems([])).toThrow();
    expect(() => cleanItems('schedule')).toThrow();
    expect(() => cleanItems(Array.from({ length: 61 }, (_, i) => `word${i}`))).toThrow();
  });
});

describe('readAloud', () => {
  const reply = (mimeType: string, data: Buffer) =>
    ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType, data: data.toString('base64') } }] } }] }) }) as Response;

  it('wraps raw samples into a WAV file', async () => {
    const out = Buffer.from(await readAloud(['a'], 'key', vi.fn(async () => reply('audio/l16; rate=24000', Buffer.from([1, 2, 3, 4])))), 'base64');
    expect(out.subarray(0, 4).toString()).toBe('RIFF');
    expect(out.readUInt32LE(24)).toBe(24000);
    expect(out.length).toBe(48);
    expect(toWav(Buffer.alloc(2), 8000).readUInt32LE(40)).toBe(2);
  });

  it('moves to the next voice and reports failure when none answers', async () => {
    const wav = Buffer.from('RIFFxxxx');
    const fetchFn = vi.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce(reply('audio/wav', wav));
    expect(await readAloud(['a'], 'key', fetchFn)).toBe(wav.toString('base64'));
    await expect(readAloud(['a'], 'key', vi.fn(async () => ({ ok: false }) as Response))).rejects.toMatchObject({ status: 503 });
    await expect(readAloud(['a'], undefined)).rejects.toMatchObject({ status: 503 });
  });
});
