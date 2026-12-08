import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { geminiFetch } from '../common/gemini.js';

export interface SentenceItem {
  /** A word or phrase exactly as it appears in the sentence. */
  text: string;
  kind: 'word' | 'phrase';
  ipa: string;
  /** What it means in this sentence, in Vietnamese. */
  meaning: string;
}

const MAX_ITEMS = 15;
const MAX_CACHED = 2000;

const squash = (v: string) => v.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

/** Keeps only what is really in the sentence: the model sometimes adds words of its own or rewrites a phrase. */
export function cleanItems(raw: unknown, sentence: string): SentenceItem[] {
  const haystack = ` ${squash(sentence)} `;
  const seen = new Set<string>();
  const out: SentenceItem[] = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    const text = typeof entry?.text === 'string' ? entry.text.trim().slice(0, 80) : '';
    const meaning = typeof entry?.meaning === 'string' ? entry.meaning.trim().slice(0, 200) : '';
    const key = squash(text);
    if (!key || !meaning || seen.has(key) || !haystack.includes(` ${key} `)) continue;
    seen.add(key);
    const ipa = typeof entry.ipa === 'string' ? entry.ipa.trim().slice(0, 120).replace(/^\/+|\/+$/g, '') : '';
    out.push({ text, kind: key.includes(' ') ? 'phrase' : 'word', ipa: ipa ? `/${ipa}/` : '', meaning });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

/** The words and phrases worth learning in one practised sentence. */
@Injectable()
export class SentenceVocabularyService {
  private readonly logger = new Logger(SentenceVocabularyService.name);
  /** Learners of the same video meet the same sentences, so each is asked about once while the server runs. */
  private readonly cache = new Map<string, SentenceItem[]>();

  cached(sentence: string): SentenceItem[] | undefined {
    return this.cache.get(sentence);
  }

  async analyse(sentence: string): Promise<SentenceItem[]> {
    const known = this.cache.get(sentence);
    if (known) return known;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new ServiceUnavailableException('Máy chủ chưa cấu hình AI để giải nghĩa từ.');

    const prompt = `Bạn giúp người Việt học tiếng Anh. Câu: ${JSON.stringify(sentence)}
Liệt kê các từ và cụm từ đáng học trong câu này, theo thứ tự xuất hiện:
- "cụm từ": cụm động từ, cụm cố định, collocation, thành ngữ (ví dụ "look forward to", "room service");
- "từ": danh từ, động từ, tính từ, trạng từ có nghĩa. Bỏ qua mạo từ, đại từ, giới từ đứng một mình và tên riêng.
"text" phải chép đúng y như trong câu. "ipa" là phiên âm IPA giọng Mỹ của cả "text". "meaning" là nghĩa tiếng Việt ngắn gọn đúng với ngữ cảnh câu này.
Chỉ trả về JSON Array: [{"text": "...", "ipa": "...", "meaning": "..."}], tối đa ${MAX_ITEMS} mục.`;

    try {
      const response = await geminiFetch(apiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json' } }),
      });
      if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
      const data: any = await response.json();
      const items = cleanItems(JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'null'), sentence);
      if (items.length === 0) throw new Error('nothing usable in the answer');
      if (this.cache.size >= MAX_CACHED) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(sentence, items);
      return items;
    } catch (error) {
      this.logger.warn(`sentence analysis failed: ${error instanceof Error ? error.message : error}`);
      throw new ServiceUnavailableException('AI đang bận, chưa lấy được nghĩa các từ. Thử lại sau ít phút.');
    }
  }
}
