import { describe, expect, it, afterEach } from 'vitest';
import { NotesController } from './notes.controller.js';

describe('NotesController audio', () => {
  const key = process.env.GEMINI_API_KEY;
  afterEach(() => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
  });

  it('does not count a file that could not be made against the learner', async () => {
    delete process.env.GEMINI_API_KEY; // the voice is not configured, so every attempt fails
    const controller = new NotesController({} as never);
    const req = { user: { id: 7 } };
    // the limit is 8 files; without the refund the 9th failure would be "too many" (429) instead of "unavailable" (503)
    for (let i = 0; i < 12; i++) {
      await expect(controller.audio(req, { words: ['apple'] })).rejects.toMatchObject({ status: 503 });
    }
  });

  it('still limits the files that were made', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const original = globalThis.fetch;
    // a voice answer with audio data
    globalThis.fetch = (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.alloc(100).toString('base64'), mimeType: 'audio/L16;rate=24000' } }] } }] }), { status: 200 })) as typeof fetch;
    try {
      const controller = new NotesController({} as never);
      const req = { user: { id: 8 } };
      for (let i = 0; i < 8; i++) await controller.audio(req, { words: [`word${i}`] });
      await expect(controller.audio(req, { words: ['one more'] })).rejects.toMatchObject({ status: 429 });
    } finally {
      globalThis.fetch = original;
    }
  });
});
