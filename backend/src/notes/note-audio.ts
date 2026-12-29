import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';

/** Tried in order: the first that answers wins. */
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
export const MAX_ITEMS = 60;
const MAX_LENGTH = 80;

/** The words to read: English words and short phrases only, each once. */
export function cleanItems(input: unknown): string[] {
  const list = Array.isArray(input) ? input : [];
  const seen = new Map<string, string>();
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const item = raw.replace(/\s+/g, ' ').trim();
    // letters, digits and everyday punctuation: nothing that reads as an instruction block or another language
    if (item && item.length <= MAX_LENGTH && /^[A-Za-z0-9][A-Za-z0-9 ',.?!()-]*$/.test(item)) seen.set(item.toLowerCase(), item);
  }
  const items = [...seen.values()];
  if (!items.length) throw new BadRequestException('Chưa có từ tiếng Anh nào để đọc.');
  if (items.length > MAX_ITEMS) throw new BadRequestException(`Mỗi file đọc tối đa ${MAX_ITEMS} từ. Hãy chọn ít hơn.`);
  return items;
}

/** Puts a WAV header in front of raw 16-bit mono samples. */
export function toWav(pcm: Buffer, rate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * What the voice is given. Speech models read out everything they receive, so it holds only the words
 * themselves (each said twice, a blank line between for a pause), never an instruction.
 */
export function script(items: string[]): string {
  return items.map((item) => `${item}.\n\n${item}.`).join('\n\n');
}

/** Reads the items aloud, each twice, and returns a WAV file as base64. */
export async function readAloud(items: string[], apiKey: string | undefined, fetchFn: typeof fetch = fetch): Promise<string> {
  if (!apiKey) throw new ServiceUnavailableException('Máy chủ chưa cấu hình giọng đọc.');
  const text = script(items);
  const body = JSON.stringify({
    contents: [{ parts: [{ text }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } },
  });
  for (const model of MODELS) {
    try {
      const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) continue;
      const data: any = await res.json();
      const part = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!part?.data) continue;
      if (/wav/i.test(part.mimeType)) return part.data;
      const rate = Number(/rate=(\d+)/.exec(part.mimeType)?.[1]) || 24000;
      return toWav(Buffer.from(part.data, 'base64'), rate).toString('base64');
    } catch {
      // timed out or unreachable: try the next voice
    }
  }
  throw new ServiceUnavailableException('Giọng đọc đang bận, chưa tạo được file. Hãy thử lại sau ít phút.');
}
