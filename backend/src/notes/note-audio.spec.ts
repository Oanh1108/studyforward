import { describe, expect, it, vi } from 'vitest';
import { cleanItems, readAloud, script, toWav } from './note-audio.js';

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

describe('script', () => {
  it('holds only the words, each twice, and no instruction to read out', () => {
    expect(script(['schedule'])).toBe('schedule.\n\nschedule.');
    expect(script(['a', 'b'])).toBe('a.\n\na.\n\nb.\n\nb.');
  });
  it('sends that script to the voice', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: 'AAAA' } }] } }] }) }) as Response);
    await readAloud(['schedule'], 'key', fetchFn);
    const sent = JSON.parse((fetchFn.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent.contents[0].parts[0].text).toBe('schedule.\n\nschedule.');
  });
});
