import { describe, expect, it } from 'vitest';
import { inCourseLanguage } from './course-language.js';

describe('inCourseLanguage', () => {
  const prompt = 'You are an English partner. Speak natural English.';

  it('leaves the English prompt as it is', () => {
    expect(inCourseLanguage(prompt)).toBe(prompt);
    expect(inCourseLanguage(prompt, 'en')).toBe(prompt);
  });

  it('asks for the other language everywhere English was asked for', () => {
    const korean = inCourseLanguage(prompt, 'ko');
    expect(korean).toContain('You are an Korean partner. Speak natural Korean.');
    expect(korean).toContain('studying Korean');
  });
});
