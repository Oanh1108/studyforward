import { afterEach, describe, expect, it, vi } from 'vitest';
import { geminiFetch } from './gemini.js';

describe('geminiFetch with a total time limit', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stops trying other models once the time is used up', async () => {
    // each call hangs until its own signal gives up
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason))),
    );
    vi.stubGlobal('fetch', fetchMock);
    const started = Date.now();
    await expect(geminiFetch('key', {}, 60)).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('still moves to the next model within the limit', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    await expect(geminiFetch('key', {}, 5000)).resolves.toMatchObject({ status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
