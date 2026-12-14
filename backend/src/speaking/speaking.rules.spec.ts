import { parseGuide } from './speaking.rules.js';
import { describe, expect, it } from 'vitest';
import { LEVELS, TOPICS, clampInt, cleanText, isUuid, normalizeLanguage, normalizeLevel, normalizeTopic, shuffle } from './speaking.rules.js';
import { SPEAKING_BANK } from './speaking-bank.js';

describe('speaking rules', () => {
  it('keeps scores and counts inside their range', () => {
    expect(clampInt(100_000_000, 0, 100)).toBe(100);
    expect(clampInt(-1, 1, 20)).toBe(1);
    expect(clampInt(null, 0, 100)).toBe(0);
    expect(clampInt('abc', 1, 20)).toBe(1);
    expect(clampInt(87.6, 0, 100)).toBe(88);
  });

  it('moves old topics and plus levels onto ones the app offers', () => {
    expect(normalizeTopic('Phỏng vấn')).toBe('Công việc');
    expect(normalizeTopic('Du lịch')).toBe('Du lịch');
    expect(normalizeLevel('B1+')).toBe('B1');
    expect(normalizeLevel('A2')).toBe('A2');
  });

  it('rejects unknown languages, ids and non-text values', () => {
    expect(normalizeLanguage('xx')).toBe('en');
    expect(normalizeLanguage('ko')).toBe('ko');
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid('674e9864-6666-4612-8e21-c8c987836206')).toBe(true);
    expect(cleanText({}, 10)).toBe('');
    expect(cleanText('  abcdef  ', 3)).toBe('abc');
  });

  it('shuffles without losing or repeating items', () => {
    const items = [1, 2, 3, 4, 5];
    expect([...shuffle(items)].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('built-in sentence bank', () => {
  it('has at least five sentences for every topic from A1 to B2', () => {
    for (const topic of TOPICS) {
      for (const level of LEVELS.slice(0, 4)) {
        const n = SPEAKING_BANK.filter((p) => p.topic === topic && p.level === level).length;
        expect(n, `${topic} ${level}`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('has no duplicate or empty entries', () => {
    const sentences = SPEAKING_BANK.map((p) => p.sentence.toLowerCase());
    expect(new Set(sentences).size).toBe(sentences.length);
    expect(SPEAKING_BANK.every((p) => p.sentence.trim() && p.meaningVi.trim())).toBe(true);
  });
});

describe('parseGuide', () => {
  const sentence = 'I hope to improve my speaking skills.';

  it('keeps the pattern and at most four complete words', () => {
    const words = [{ word: 'improve', meaning: 'cải thiện' }, { word: 'no meaning' }, ...Array(5).fill({ word: 'skill', meaning: 'kỹ năng' })];
    const guide = parseGuide({ pattern: 'I hope to [động từ] my [danh từ]', explanation: 'Nói về mong muốn.', vocabulary: words }, sentence);
    expect(guide?.pattern).toBe('I hope to [động từ] my [danh từ]');
    expect(guide?.vocabulary).toHaveLength(4);
  });

  it('refuses an empty answer and one that just repeats the sentence', () => {
    expect(parseGuide(null, sentence)).toBeNull();
    expect(parseGuide({ pattern: '' }, sentence)).toBeNull();
    expect(parseGuide({ pattern: 'i hope to improve my speaking skills' }, sentence)).toBeNull();
  });
});
