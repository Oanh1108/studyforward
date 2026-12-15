import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  YoutubeTranscript,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
  YoutubeTranscriptTooManyRequestError,
} from 'youtube-transcript';
import { MediaService } from './media.service.js';

vi.mock('youtube-transcript', async (importOriginal) => {
  const actual = await importOriginal<typeof import('youtube-transcript')>();
  return { ...actual, YoutubeTranscript: { fetchTranscript: vi.fn() } };
});

/** Stands in for the cache table. */
function cacheRepo() {
  const rows = new Map<string, unknown>();
  const storedAt = new Map<string, Date>();
  return {
    rows,
    storedAt,
    findOne: vi.fn(async ({ where }: { where: { videoId: string } }) =>
      rows.has(where.videoId) ? { videoId: where.videoId, segmentsJson: rows.get(where.videoId), updatedAt: storedAt.get(where.videoId) ?? new Date() } : null,
    ),
    upsert: vi.fn(async (row: { videoId: string; segmentsJson: unknown }) => {
      rows.set(row.videoId, row.segmentsJson);
      storedAt.set(row.videoId, new Date());
    }),
  };
}

const service = (cache = cacheRepo()) => new MediaService({} as never, cache as never);
const direct = vi.mocked(YoutubeTranscript.fetchTranscript);

describe('MediaService.fetchTranscript', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    direct.mockReset();
    delete process.env.SUPADATA_API_KEY;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete process.env.SUPADATA_API_KEY;
  });

  it('uses YouTube directly when it answers', async () => {
    direct.mockResolvedValue([{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en' }]);
    const result = await service().fetchTranscript('abc');
    expect(result.segments).toEqual([{ startTime: 1, endTime: 3, text: 'Hello there.' }]);
  });

  it('asks for English instead of taking whichever caption track comes first', async () => {
    direct.mockResolvedValue([{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en' }]);
    await service().fetchTranscript('abc');
    expect(direct).toHaveBeenCalledWith('abc', { lang: 'en', fetch: expect.any(Function) });
  });

  it('takes a regional English track when there is no plain one', async () => {
    direct
      .mockRejectedValueOnce(new YoutubeTranscriptNotAvailableLanguageError('en', ['ar', 'en-GB'], 'abc'))
      .mockResolvedValueOnce([{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en-GB' }]);
    await service().fetchTranscript('abc');
    expect(direct).toHaveBeenLastCalledWith('abc', { lang: 'en-GB', fetch: expect.any(Function) });
  });

  it('says so when a video has no English captions at all', async () => {
    direct.mockRejectedValue(new YoutubeTranscriptNotAvailableLanguageError('en', ['ar', 'fr'], 'abc'));
    await expect(service().fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'NO_CAPTIONS' } });
    expect(direct).toHaveBeenCalledTimes(1);
  });

  it('ignores captions stored before the language was asked for', async () => {
    const cache = cacheRepo();
    cache.rows.set('abc', [{ startTime: 0, endTime: 1, text: 'مرحبا' }]);
    direct.mockResolvedValue([{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en' }]);
    const result = await service(cache).fetchTranscript('abc');
    expect(result.segments[0].text).toBe('Hello there.');
  });

  it('leaves out credits and sound cues that cannot be written down', async () => {
    direct.mockResolvedValue([
      { text: 'Translator: Joseph Geni\nReviewer: Morton Bast\nWhen I was 27,', offset: 0, duration: 2000, lang: 'en' },
      { text: '(Laughter)', offset: 2000, duration: 1000, lang: 'en' },
      { text: '[Music] I left (and I mean it)\na job.', offset: 3000, duration: 2000, lang: 'en' },
    ]);
    const result = await service().fetchTranscript('abc');
    expect(result.segments.map((x) => x.text)).toEqual(['When I was 27, I left (and I mean it) a job.']);
  });

  it('answers BLOCKED when YouTube refuses the server and no fallback is configured', async () => {
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    await expect(service().fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'BLOCKED' } });
  });

  it('asks the transcript service when YouTube refuses the server and a key is configured', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ content: [{ text: 'From the service.', offset: 0, duration: 1500 }] }) });
    vi.stubGlobal('fetch', fetchMock);
    const result = await service().fetchTranscript('abc');
    expect(result.segments).toEqual([{ startTime: 0, endTime: 1.5, text: 'From the service.' }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks the transcript service when YouTube lists captions but refuses the caption file', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    vi.stubGlobal('fetch', vi.fn(async (input: string) =>
      input.includes('timedtext')
        ? new Response('Sorry', { status: 429 })
        : new Response(JSON.stringify({ lang: 'en', content: [{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en' }] }), { status: 200 }),
    ));
    // what the library does with a 429: it reports the video as having no captions
    direct.mockImplementation(async (_id, config) => {
      await config!.fetch!('https://www.youtube.com/api/timedtext?v=abc');
      throw new YoutubeTranscriptNotAvailableError('abc');
    });
    const result = await service().fetchTranscript('abc');
    expect(result.segments).toEqual([{ startTime: 1, endTime: 3, text: 'Hello there.' }]);
  });

  it('does not spend a fallback request on a video that has no captions', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    direct.mockRejectedValue(new YoutubeTranscriptDisabledError('abc'));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(service().fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'NO_CAPTIONS' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the original answer when the fallback fails too', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 500, ok: false, json: async () => ({}) }));
    await expect(service().fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'BLOCKED' } });
  });

  const hello = [{ text: 'Hello there.', offset: 1000, duration: 2000, lang: 'en' }];
  const helloSegments = [{ startTime: 1, endTime: 3, text: 'Hello there.' }];

  it('answers from the cache without asking YouTube or the transcript service', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const cache = cacheRepo();
    cache.rows.set('en2:abc', helloSegments);

    await expect(service(cache).fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
    expect(direct).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stores what it fetched and serves the next request from the cache', async () => {
    direct.mockResolvedValue(hello);
    const cache = cacheRepo();
    const media = service(cache);

    await media.fetchTranscript('abc');
    expect(cache.upsert).toHaveBeenCalledWith({ videoId: 'en2:abc', segmentsJson: helloSegments }, ['videoId']);
    await expect(media.fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
    expect(direct).toHaveBeenCalledTimes(1);
  });

  it('stores nothing when the transcript cannot be fetched, and tries again next time', async () => {
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    const cache = cacheRepo();
    const media = service(cache);

    await expect(media.fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'BLOCKED' } });
    await expect(media.fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'BLOCKED' } });
    expect(cache.upsert).not.toHaveBeenCalled();
    expect(direct).toHaveBeenCalledTimes(2);
  });

  it('stores nothing when the transcript is empty', async () => {
    direct.mockResolvedValue([]);
    const cache = cacheRepo();
    await service(cache).fetchTranscript('abc');
    expect(cache.upsert).not.toHaveBeenCalled();
  });

  it('fetches again when the stored transcript is empty', async () => {
    direct.mockResolvedValue(hello);
    const cache = cacheRepo();
    cache.rows.set('en2:abc', []);
    await expect(service(cache).fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
    expect(cache.rows.get('en2:abc')).toEqual(helloSegments);
  });

  it('spends one fallback request when several people ask for the same new video at once', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    const fetchMock = vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ content: [{ text: 'Once.', offset: 0, duration: 1000 }] }) });
    vi.stubGlobal('fetch', fetchMock);
    const cache = cacheRepo();
    const media = service(cache);

    const results = await Promise.all([media.fetchTranscript('abc'), media.fetchTranscript('abc'), media.fetchTranscript('abc')]);
    expect(results.map((r) => r.segments[0].text)).toEqual(['Once.', 'Once.', 'Once.']);
    expect(direct).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(cache.upsert).toHaveBeenCalledTimes(1);
  });

  it('still returns the transcript when the cache table cannot be used', async () => {
    direct.mockResolvedValue(hello);
    const cache = cacheRepo();
    cache.findOne.mockRejectedValue(new Error('db down'));
    cache.upsert.mockRejectedValue(new Error('db down'));
    await expect(service(cache).fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
  });

  it('rejects a request without a video id instead of reading the cache', async () => {
    const cache = cacheRepo();
    await expect(service(cache).fetchTranscript(undefined as never)).rejects.toMatchObject({ status: 400 });
    expect(cache.findOne).not.toHaveBeenCalled();
  });

  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const old = [{ startTime: 0, endTime: 1, text: 'Old captions.' }];

  it('fetches again once the stored transcript is more than 30 days old', async () => {
    direct.mockResolvedValue(hello);
    const cache = cacheRepo();
    cache.rows.set('en2:abc', old);
    cache.storedAt.set('en2:abc', daysAgo(31));
    const media = service(cache);

    await expect(media.fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
    await media.fetchTranscript('abc');
    expect(direct).toHaveBeenCalledTimes(1);
  });

  it('keeps serving the old transcript when it cannot be refreshed', async () => {
    const cache = cacheRepo();
    cache.rows.set('en2:abc', old);
    cache.storedAt.set('en2:abc', daysAgo(31));

    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    await expect(service(cache).fetchTranscript('abc')).resolves.toEqual({ success: true, segments: old });
    direct.mockResolvedValue([]);
    await expect(service(cache).fetchTranscript('abc')).resolves.toEqual({ success: true, segments: old });
    expect(cache.upsert).not.toHaveBeenCalled();
  });

  it('waits ten minutes before paying for the same failed video again', async () => {
    process.env.SUPADATA_API_KEY = 'key';
    direct.mockRejectedValue(new YoutubeTranscriptTooManyRequestError());
    const fetchMock = vi.fn().mockResolvedValue({ status: 500, ok: false, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const media = service();
    const ask = () => expect(media.fetchTranscript('abc')).rejects.toMatchObject({ response: { code: 'BLOCKED' } });

    await ask();
    await ask();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(direct).toHaveBeenCalledTimes(2); // YouTube itself is free, so it is still tried

    clock.mockReturnValue(1_000_000 + 10 * 60 * 1000 + 1);
    await ask();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives times in seconds when YouTube answers in its older, seconds-based format', async () => {
    direct.mockResolvedValue([{ text: 'Hello there.', offset: 1, duration: 2, lang: 'en' }]);
    await expect(service().fetchTranscript('abc')).resolves.toEqual({ success: true, segments: helloSegments });
  });
});

describe('MediaService.saveVideoLesson', () => {
  const lessons = () => {
    const repo = {
      findOne: vi.fn(async () => null),
      count: vi.fn(async () => 0),
      create: vi.fn((row: object) => row),
      save: vi.fn(async (row: object) => row),
      delete: vi.fn(),
    };
    return { repo, media: new MediaService(repo as never, {} as never) };
  };

  it('refuses a request without a proper video id before touching any lesson', async () => {
    const { repo, media } = lessons();
    for (const id of [undefined, '', 'short', { $ne: 1 }]) {
      await expect(media.saveVideoLesson(1, { youtubeVideoId: id as never, title: 't', transcriptData: '[]' })).rejects.toMatchObject({ status: 400 });
    }
    expect(repo.findOne).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('keeps scores within what is possible and gives an untitled lesson a name', async () => {
    const { media } = lessons();
    await expect(
      media.saveVideoLesson(1, { youtubeVideoId: 'LGqxqxDysO4', title: '  ', transcriptData: '[]', scoreCorrect: 999, scoreTotal: 3 }),
    ).resolves.toMatchObject({ title: 'YouTube Practice', scoreCorrect: 3, scoreTotal: 3 });
  });

  it('answers not-found for an id that is not a number', async () => {
    const { repo, media } = lessons();
    await expect(media.deleteVideoLesson(1, Number('abc'))).rejects.toMatchObject({ status: 404 });
    await expect(media.getVideo(1, Number('abc'))).rejects.toMatchObject({ status: 404 });
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
