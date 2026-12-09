import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { put, del } = vi.hoisted(() => ({ put: vi.fn(), del: vi.fn() }));
vi.mock('@vercel/blob', () => ({ put, del }));

import { imageType, removeStoredImage, storeImage } from './image-store.js';

const png = Buffer.from('\x89PNG\r\n\x1a\nrest', 'latin1');
const store = 'https://abc123.public.blob.vercel-storage.com';

beforeEach(() => {
  put.mockReset().mockResolvedValue({ url: `${store}/avatars/7/x.png` });
  del.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe('imageType', () => {
  it('knows the four accepted kinds by their content', () => {
    const kinds = ['\xff\xd8\xff\xe0', '\x89PNG\r\n\x1a\n', 'GIF89a', 'RIFF\0\0\0\0WEBP'];
    expect(kinds.map((head) => imageType(Buffer.from(head, 'latin1'))?.ext)).toEqual(['jpg', 'png', 'gif', 'webp']);
  });

  it('refuses anything else, whatever it is called', () => {
    for (const body of ['<html><script>alert(1)</script>', '<svg xmlns="http://www.w3.org/2000/svg">', 'RIFF\0\0\0\0WAVE', '']) {
      expect(imageType(Buffer.from(body))).toBeNull();
    }
  });
});

describe('storeImage', () => {
  it('puts the picture in the folder of its owner on Blob', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'token');
    await expect(storeImage('avatars', 7, png, imageType(png)!)).resolves.toBe(`${store}/avatars/7/x.png`);
    const [path, , options] = put.mock.calls[0];
    expect(path).toMatch(/^avatars\/7\/[\w-]+\.png$/);
    expect(options).toEqual({ access: 'public', contentType: 'image/png' });
  });

  it('refuses to keep a picture on the disk of a hosted server', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', '');
    vi.stubEnv('NODE_ENV', 'production');
    await expect(storeImage('avatars', 7, png, imageType(png)!)).rejects.toThrow('kho lưu ảnh');
    expect(put).not.toHaveBeenCalled();
  });
});

describe('removeStoredImage', () => {
  beforeEach(() => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'token');
  });

  it("deletes the user's own earlier picture", async () => {
    await removeStoredImage(`${store}/avatars/7/old.png`, 'avatars', 7);
    expect(del).toHaveBeenCalledWith(`${store}/avatars/7/old.png`);
  });

  it('touches no other file', async () => {
    for (const url of [
      `${store}/avatars/8/old.png`,
      `${store}/avatars/77/old.png`,
      `${store}/covers/7/old.png`,
      `${store}/course-videos/a.mp4`,
      `${store}/avatars/7/../8/old.png`,
      'https://example.com/avatars/7/old.png',
      'http://localhost:3002/uploads/avatars/old.png',
      '',
    ]) {
      await removeStoredImage(url, 'avatars', 7);
    }
    expect(del).not.toHaveBeenCalled();
  });

  it('does not fail the upload when deleting fails', async () => {
    del.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(removeStoredImage(`${store}/avatars/7/old.png`, 'avatars', 7)).resolves.toBeUndefined();
  });
});
