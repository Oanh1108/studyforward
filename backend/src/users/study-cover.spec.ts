import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpdateUserProfileDto } from './users.service.js';

const problems = async (studyCover: unknown) => (await validate(plainToInstance(UpdateUserProfileDto, { studyCover }))).length;

describe('the folder banner link', () => {
  it('is checked the same way', async () => {
    const count = async (vocabBanner: string) => (await validate(plainToInstance(UpdateUserProfileDto, { vocabBanner }))).length;
    expect(await count('https://example.com/a.jpg')).toBe(0);
    expect(await count('')).toBe(0);
    expect(await count('javascript:alert(1)')).toBeGreaterThan(0);
  });
});

describe('the study picture link', () => {
  it('takes an https link, or empty to remove it', async () => {
    expect(await problems('https://example.com/a.jpg')).toBe(0);
    expect(await problems('')).toBe(0);
  });

  it('refuses anything else', async () => {
    for (const bad of ['http://example.com/a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'https://a b', 'https://x.test/' + 'a'.repeat(2000), 7]) {
      expect(await problems(bad), String(bad).slice(0, 40)).toBeGreaterThan(0);
    }
  });
});
