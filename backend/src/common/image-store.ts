/**
 * Where profile pictures are kept. The hosted server's disk is wiped on every deploy, so they go to Vercel Blob;
 * a developer's machine without a token keeps them in uploads/.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { del, put } from '@vercel/blob';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';

export type ImageFolder = 'avatars' | 'covers';

/** Reads the kind of picture from its first bytes: the name and type sent by the browser can say anything. */
export function imageType(data: Buffer): { ext: string; contentType: string } | null {
  const startsWith = (bytes: string, at = 0) => data.subarray(at, at + bytes.length).toString('latin1') === bytes;
  if (startsWith('\xff\xd8\xff')) return { ext: 'jpg', contentType: 'image/jpeg' };
  if (startsWith('\x89PNG\r\n\x1a\n')) return { ext: 'png', contentType: 'image/png' };
  if (startsWith('GIF87a') || startsWith('GIF89a')) return { ext: 'gif', contentType: 'image/gif' };
  if (startsWith('RIFF') && startsWith('WEBP', 8)) return { ext: 'webp', contentType: 'image/webp' };
  return null;
}

export async function storeImage(
  folder: ImageFolder,
  userId: number,
  data: Buffer,
  type: { ext: string; contentType: string },
): Promise<string> {
  const name = `${randomUUID()}.${type.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`${folder}/${userId}/${name}`, data, { access: 'public', contentType: type.contentType });
    return blob.url;
  }

  // The same test main.ts uses for "this is a hosted server". Saving to its disk would lose the picture later.
  if (process.env.NODE_ENV === 'production' || process.env.DATABASE_URL) {
    throw new ServiceUnavailableException('Máy chủ chưa được cấu hình kho lưu ảnh.');
  }

  const dir = join(process.cwd(), 'uploads', folder);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), data);
  const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3002}`;
  return `${backendUrl}/uploads/${folder}/${name}`;
}

/**
 * Deletes the picture a new one replaced. A profile accepts any address as its picture, so only a file stored for
 * this user in this folder is touched: never another user's picture, a course video or a recording.
 */
export async function removeStoredImage(url: string | undefined, folder: ImageFolder, userId: number): Promise<void> {
  if (!url || !process.env.BLOB_READ_WRITE_TOKEN || !URL.canParse(url)) return;
  const { protocol, hostname, pathname, href } = new URL(url);
  if (protocol !== 'https:' || !hostname.endsWith('.public.blob.vercel-storage.com')) return;
  if (!new RegExp(`^/${folder}/${userId}/[\\w.-]+$`).test(pathname)) return;
  try {
    await del(href);
  } catch (error) {
    // The new picture is already saved; a file left behind must not fail the upload.
    console.warn('Could not delete a replaced picture:', error);
  }
}
