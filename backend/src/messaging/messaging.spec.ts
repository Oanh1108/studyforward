import { describe, expect, it } from 'vitest';
import { decodedSize, looksLike, mayMessage, pairKey, preview, STRANGER_LIMIT, strangerMayWrite, validSticker } from './messaging.rules.js';

const b64 = (bytes: number[] | string) => Buffer.from(bytes as string).toString('base64');

describe('messaging rules', () => {
  it('two people have one key, whoever comes first', () => {
    expect(pairKey(12, 3)).toBe('3:12');
    expect(pairKey(3, 12)).toBe('3:12');
  });

  it('strangers cannot write to each other; friends and admins can', () => {
    expect(mayMessage(false, false, false)).toBe(false);
    expect(mayMessage(false, false, true)).toBe(true);
    expect(mayMessage(false, true, false)).toBe(true);
    expect(mayMessage(true, false, false)).toBe(true);
  });

  it('a stranger may write a few messages in a row, then waits for an answer', () => {
    expect(strangerMayWrite(0)).toBe(true);
    expect(strangerMayWrite(STRANGER_LIMIT - 1)).toBe(true);
    expect(strangerMayWrite(STRANGER_LIMIT)).toBe(false);
  });

  it('a sticker must be one we have; other text passes', () => {
    expect(validSticker('sticker:party')).toBe(true);
    expect(validSticker('sticker:nope')).toBe(false);
    expect(validSticker('chào bạn')).toBe(true);
  });

  it('a file must be what its type says', () => {
    expect(looksLike('image/png', b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toBe(true);
    expect(looksLike('image/png', b64('<svg onload=alert(1)>'))).toBe(false);
    expect(looksLike('application/pdf', b64('%PDF-1.7 ...'))).toBe(true);
    expect(looksLike('text/plain', b64('xin chào'))).toBe(true);
    expect(looksLike('text/plain', b64([1, 0, 2]))).toBe(false);
    expect(looksLike('image/jpeg', 'not base64!')).toBe(false);
  });

  it('measures the decoded size', () => {
    expect(decodedSize(b64('hello'))).toBe(5);
  });

  it('shows a file by what it is when there are no words', () => {
    expect(preview('', 'a.png', 'image/png')).toBe('Đã gửi một ảnh');
    expect(preview('', 'bai.pdf', 'application/pdf')).toBe('Đã gửi tệp bai.pdf');
    expect(preview('  chào\n bạn ', 'a.png', 'image/png')).toBe('chào bạn');
    expect(preview('sticker:party', null, null)).toBe('Đã gửi một nhãn dán');
  });
});
