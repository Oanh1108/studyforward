import { afterEach, describe, expect, it, vi } from 'vitest';
import { SentenceVocabularyService, cleanItems } from './sentence-vocabulary.service.js';

const sentence = 'We are looking forward to the hotel’s room service.';
const answer = (items: unknown) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(items) }] } }] }) });

describe('sentence vocabulary', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
  });

  it('keeps only what is really in the sentence, once each', () => {
    const items = cleanItems(
      [
        { text: 'looking forward to', ipa: 'ˈlʊkɪŋ', meaning: 'mong đợi' },
        { text: 'room service', ipa: '/ruːm/', meaning: 'phục vụ phòng' },
        { text: 'Room Service', ipa: '', meaning: 'lặp' },
        { text: "hotel's", ipa: '', meaning: 'của khách sạn' },
        { text: 'breakfast', ipa: '', meaning: 'bịa thêm' },
        { text: 'look forward', ipa: '', meaning: 'viết lại khác câu' },
        { text: 'forward', ipa: '', meaning: '' },
      ],
      sentence,
    );
    expect(items.map((i) => [i.text, i.kind, i.ipa])).toEqual([
      ['looking forward to', 'phrase', '/ˈlʊkɪŋ/'],
      ['room service', 'phrase', '/ruːm/'],
      ["hotel's", 'word', ''],
    ]);
  });

  it('asks the AI once per sentence', async () => {
    process.env.GEMINI_API_KEY = 'key';
    const fetchMock = vi.fn().mockResolvedValue(answer([{ text: 'service', ipa: 'ˈsɜːrvɪs', meaning: 'dịch vụ' }]));
    vi.stubGlobal('fetch', fetchMock);
    const service = new SentenceVocabularyService();
    await service.analyse(sentence);
    const again = await service.analyse(sentence);
    expect(again[0].meaning).toBe('dịch vụ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not remember a failed answer', async () => {
    process.env.GEMINI_API_KEY = 'key';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer('not a list')));
    const service = new SentenceVocabularyService();
    await expect(service.analyse(sentence)).rejects.toMatchObject({ status: 503 });
    expect(service.cached(sentence)).toBeUndefined();
  });

  it('says so when no AI is configured', async () => {
    await expect(new SentenceVocabularyService().analyse(sentence)).rejects.toMatchObject({ status: 503 });
  });
});
