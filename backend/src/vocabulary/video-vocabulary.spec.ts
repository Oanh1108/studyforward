import { describe, expect, it } from 'vitest';
import { cleanWords } from './video-vocabulary.service.js';

const transcript = "I wish I could be more productive, but I'm trying.";
const word = (over: Record<string, unknown> = {}) => ({ word: 'productive', form: 'productive', level: 'b2', pos: 'adj', definition: 'achieving a lot', meaning: 'năng suất', ...over });

describe('cleanWords', () => {
  it('keeps a complete word that is said in the video', () => {
    expect(cleanWords([word()], transcript)).toEqual([word({ level: 'B2' })]);
  });

  it('accepts a dictionary form when the form said is in the video', () => {
    expect(cleanWords([word({ word: 'try', form: 'trying' })], transcript)).toHaveLength(1);
  });

  it('drops invented, incomplete, repeated and ungraded words', () => {
    const raw = [word(), word(), word({ word: 'mango', form: 'mango' }), word({ word: 'wish', form: 'wish', meaning: '' }), word({ word: 'more', form: 'more', level: 'Z9' })];
    expect(cleanWords(raw, transcript)).toHaveLength(1);
  });

  it('answers an empty list for anything that is not a list', () => {
    expect(cleanWords(null, transcript)).toEqual([]);
    expect(cleanWords({ word: 'x' }, transcript)).toEqual([]);
  });
});
