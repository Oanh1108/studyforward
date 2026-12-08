import { afterEach, describe, expect, it, vi } from 'vitest';
import { MediaService } from './media.service.js';
import { geminiFetch } from '../common/gemini.js';

vi.mock('../common/gemini.js', () => ({ geminiFetch: vi.fn() }));

const answer = (body: unknown) =>
  vi.mocked(geminiFetch).mockResolvedValue({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }) } as Response);

describe('evaluateSummary', () => {
  const service = new MediaService({} as never, {} as never);
  const input = { transcript: 'The meeting moved to Friday.', summary: 'Cuộc họp dời sang thứ sáu' };
  const key = process.env.GEMINI_API_KEY;
  afterEach(() => {
    process.env.GEMINI_API_KEY = key;
  });

  it('refuses input that is not text instead of crashing', async () => {
    await expect(service.evaluateSummary({ transcript: 12 as never, summary: input.summary })).rejects.toMatchObject({ status: 400 });
    await expect(service.evaluateSummary({ transcript: input.transcript, summary: {} as never })).rejects.toMatchObject({ status: 400 });
  });

  it('keeps the score within 0-100', async () => {
    process.env.GEMINI_API_KEY = 'test';
    answer({ score: 140, verdict: 'Tốt', coveredPoints: ['a', 5], missedPoints: 'none' });
    await expect(service.evaluateSummary(input)).resolves.toMatchObject({ score: 100, coveredPoints: ['a'], missedPoints: [] });
  });

  it('reports a failure when no score comes back, rather than marking zero', async () => {
    process.env.GEMINI_API_KEY = 'test';
    answer({ verdict: '???' });
    await expect(service.evaluateSummary(input)).rejects.toMatchObject({ status: 503 });
  });
});
