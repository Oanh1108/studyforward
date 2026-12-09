import { describe, expect, it } from 'vitest';
import { MAX_TRACKS_PER_HOLIDAY, parseYoutubeId, sanitizeMusic } from './site-theme.util';

describe('sanitizeMusic', () => {
  it('keeps valid tracks of known holidays and drops the rest', () => {
    const result = sanitizeMusic({
      tet_2027: [
        { id: 'jCcJoH1tCII', title: '  Nhạc Xuân  ' },
        { id: 'jCcJoH1tCII', title: 'trùng' },
        { id: 'short', title: 'sai độ dài' },
        { title: 'không có id' },
        null,
      ],
      unknown_holiday: [{ id: 'jCcJoH1tCII', title: 'x' }],
    });
    expect(result).toEqual({ tet_2027: [{ id: 'jCcJoH1tCII', title: 'Nhạc Xuân' }] });
  });

  it('uses the id as the title when none is given and caps the list', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `abcdefghi${String(i).padStart(2, '0')}`, title: '' }));
    const result = sanitizeMusic({ christmas_2027: many });
    expect(result.christmas_2027).toHaveLength(MAX_TRACKS_PER_HOLIDAY);
    expect(result.christmas_2027[0].title).toBe(result.christmas_2027[0].id);
  });

  it('keeps an explicitly emptied holiday, and ignores non-objects', () => {
    expect(sanitizeMusic({ tet_2027: [] })).toEqual({ tet_2027: [] });
    expect(sanitizeMusic(null)).toEqual({});
    expect(sanitizeMusic('x')).toEqual({});
  });
});

describe('parseYoutubeId', () => {
  it('reads watch, share, embed, shorts links and bare ids', () => {
    expect(parseYoutubeId('https://www.youtube.com/watch?v=jCcJoH1tCII&t=5')).toBe('jCcJoH1tCII');
    expect(parseYoutubeId('https://youtu.be/jCcJoH1tCII?si=abc')).toBe('jCcJoH1tCII');
    expect(parseYoutubeId('https://www.youtube.com/embed/jCcJoH1tCII')).toBe('jCcJoH1tCII');
    expect(parseYoutubeId('https://m.youtube.com/shorts/jCcJoH1tCII')).toBe('jCcJoH1tCII');
    expect(parseYoutubeId('jCcJoH1tCII')).toBe('jCcJoH1tCII');
  });

  it('rejects anything else', () => {
    expect(parseYoutubeId('https://example.com/watch?v=jCcJoH1tCII')).toBeNull();
    expect(parseYoutubeId('https://www.youtube.com/watch?v=tooshort')).toBeNull();
    expect(parseYoutubeId('hello world')).toBeNull();
    expect(parseYoutubeId('')).toBeNull();
  });
});
