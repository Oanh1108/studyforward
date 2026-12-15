import { describe, expect, it } from 'vitest';
import { cleanTranslations } from './subtitle-translation.service.js';

describe('cleanTranslations', () => {
  it('puts every translation on its own line, whatever order they come in', () => {
    expect(cleanTranslations([{ i: 1, vi: ' Bạn khỏe không? ' }, { i: 0, vi: 'Chào.' }], 2)).toEqual(['Chào.', 'Bạn khỏe không?']);
  });

  it('refuses an answer with a line missing, so nothing shifts or stays blank', () => {
    expect(cleanTranslations([{ i: 0, vi: 'Chào.' }], 2)).toBeNull();
    expect(cleanTranslations([{ i: 0, vi: 'Chào.' }, { i: 5, vi: 'Lạc' }], 2)).toBeNull();
    expect(cleanTranslations(null, 1)).toBeNull();
  });
});
