import { afterEach, describe, expect, it, vi } from 'vitest';
import { YoutubeTranscript } from 'youtube-transcript';
import { cleanCaptions, attachWords, fetchViaSupadata, parseWordTimes, groupIntoSegments, toMilliseconds, type RawTranscriptItem } from './youtube-transcript.util.js';

const json = (status: number, body: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => body }) as Response;

describe('groupIntoSegments', () => {
  it('ends a segment at sentence punctuation and converts milliseconds to seconds', () => {
    const segments = groupIntoSegments([
      { text: 'Hello', offset: 1000, duration: 1000 },
      { text: 'there.', offset: 2000, duration: 1000 },
      { text: 'How are you', offset: 4000, duration: 1000 },
    ]);
    expect(segments).toEqual([
      { startTime: 1, endTime: 3, text: 'Hello there.' },
      { startTime: 4, endTime: 5, text: 'How are you' },
    ]);
  });

  it('cuts a segment that runs past five seconds even without punctuation', () => {
    const segments = groupIntoSegments([
      { text: 'a', offset: 0, duration: 3000 },
      { text: 'b', offset: 3000, duration: 3000 },
      { text: 'c', offset: 6000, duration: 1000 },
    ]);
    expect(segments.map((s) => s.text)).toEqual(['a b', 'c']);
  });
});

describe('fetchViaSupadata', () => {
  afterEach(() => vi.useRealTimers());

  it('asks for the existing captions with the API key and returns the pieces', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json(200, { content: [{ text: 'Hi', offset: 500, duration: 900, lang: 'en' }, { text: '  ', offset: 1, duration: 1 }] }));
    const items = await fetchViaSupadata('LGqxqxDysO4', 'key-123', fetchFn as unknown as typeof fetch);
    expect(items).toEqual([{ text: 'Hi', offset: 500, duration: 900 }]);
    const [url, init] = fetchFn.mock.calls[0];
    expect(String(url)).toContain('mode=native');
    expect(decodeURIComponent(String(url))).toContain('v=LGqxqxDysO4');
    expect(init.headers['x-api-key']).toBe('key-123');
  });

  it('returns null when the video has no captions (206) or the transcript is empty', async () => {
    expect(await fetchViaSupadata('x', 'k', vi.fn().mockResolvedValue(json(206, {})) as unknown as typeof fetch)).toBeNull();
    expect(await fetchViaSupadata('x', 'k', vi.fn().mockResolvedValue(json(200, { content: [] })) as unknown as typeof fetch)).toBeNull();
  });

  it('throws when the service refuses the request', async () => {
    await expect(fetchViaSupadata('x', 'k', vi.fn().mockResolvedValue(json(403, {})) as unknown as typeof fetch)).rejects.toThrow('403');
  });

  it('polls a job until it completes', async () => {
    vi.useFakeTimers();
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(json(202, { jobId: 'job-1' }))
      .mockResolvedValueOnce(json(200, { status: 'active' }))
      .mockResolvedValueOnce(json(200, { status: 'completed', content: [{ text: 'Done.', offset: 0, duration: 2000 }] }));
    const pending = fetchViaSupadata('x', 'k', fetchFn as unknown as typeof fetch);
    await vi.runAllTimersAsync();
    expect(await pending).toEqual([{ text: 'Done.', offset: 0, duration: 2000 }]);
    expect(String(fetchFn.mock.calls[1][0])).toContain('/job-1');
  });
});

describe('toMilliseconds', () => {
  // The library's own parser, so the test follows what it really returns for each format.
  const parse = (xml: string): RawTranscriptItem[] => (YoutubeTranscript as any).parseTranscriptXml(xml);

  it('gives the same times for both of YouTube\'s caption formats', () => {
    const current = parse('<p t="1360" d="1680">Hello</p><p t="3040" d="2000">there.</p>');
    const older = parse('<text start="1.36" dur="1.68">Hello</text><text start="3.04" dur="2">there.</text>');
    expect(toMilliseconds(older)).toMatchObject([{ offset: 1360, duration: 1680 }, { offset: 3040, duration: 2000 }]);
    expect(toMilliseconds(current)).toEqual(current);
  });

  it('is not fooled by one very short or very long line', () => {
    const ms = [{ text: 'a', offset: 0, duration: 40 }, { text: 'b', offset: 40, duration: 2000 }, { text: 'c', offset: 2040, duration: 3000 }];
    expect(toMilliseconds(ms)).toEqual(ms);
    const seconds = [{ text: 'a', offset: 0, duration: 2 }, { text: 'music', offset: 2, duration: 180 }, { text: 'c', offset: 182, duration: 3 }];
    expect(toMilliseconds(seconds)[1]).toMatchObject({ offset: 2000, duration: 180000 });
    expect(toMilliseconds([])).toEqual([]);
  });
});

describe('word times', () => {
  const xml = `<p t="4080" d="3440"><s>&gt;&gt; Quick</s><s t="280"> question.</s><s t="1120"> Do</s></p><p t="6710" d="810" a="1">
</p><p t="6720" d="3440">English?</p><p t="654" d="2020">[music]</p>`;

  it('reads the start of every word, with entities decoded and sound cues dropped', () => {
    expect(parseWordTimes(xml)).toEqual([
      [4.08, '>> Quick'],
      [4.36, 'question.'],
      [5.2, 'Do'],
      [6.72, 'English?'],
    ]);
  });

  it('gives nothing for captions that have no per-word times', () => {
    expect(parseWordTimes('<p t="1000" d="2000">Hello there.</p>')).toEqual([]);
  });

  it('hands each word to the segment it starts in', () => {
    const out = attachWords(
      [{ startTime: 4, endTime: 6, text: 'a' }, { startTime: 6.5, endTime: 9, text: 'b' }, { startTime: 20, endTime: 21, text: 'c' }],
      [[4.1, 'x'], [6.72, 'y']],
    );
    expect(out[0].words).toEqual([[4.1, 'x']]);
    expect(out[1].words).toEqual([[6.72, 'y']]);
    expect(out[2].words).toBeUndefined();
  });
});

describe('cleanCaptions', () => {
  it('keeps the words of a song written between music notes', () => {
    const line = (text: string) => ({ text, offset: 0, duration: 1000 });
    const result = cleanCaptions([line('♪ I found a love for me ♪'), line('♪'), line('[♪ upbeat music ♪]'), line('♫ Darling, just dive right in ♫')]);
    expect(result.map((item) => item.text)).toEqual(['I found a love for me', 'Darling, just dive right in']);
  });
});
