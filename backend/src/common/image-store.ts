/**
 * Where profile pictures and the pictures on study boards are kept. The hosted server's disk is wiped on every deploy, so they go to Vercel Blob;
 * a developer's machine without a token keeps them in uploads/.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { del, list, put } from '@vercel/blob';
import { randomUUID } from 'crypto';
import { mkdir, readdir, rm, writeFile } from 'fs/promises';
import { join } from 'path';

export type ImageFolder = 'avatars' | 'covers' | 'boards';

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
  /** A study board's id: its pictures are kept together, so they can be cleared with it. */
  group?: string,
): Promise<string> {
  const name = `${randomUUID()}.${type.ext}`;
  const owned = group ? [folder, String(userId), group] : null;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(owned ? [...owned, name].join('/') : `${folder}/${userId}/${name}`, data, { access: 'public', contentType: type.contentType });
    return blob.url;
  }

  // The same test main.ts uses for "this is a hosted server". Saving to its disk would lose the picture later.
  if (process.env.NODE_ENV === 'production' || process.env.DATABASE_URL) {
    throw new ServiceUnavailableException('Máy chủ chưa được cấu hình kho lưu ảnh.');
  }

  const dir = join(process.cwd(), 'uploads', ...(owned ?? [folder]));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), data);
  const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3002}`;
  return `${backendUrl}/uploads/${(owned ?? [folder]).join('/')}/${name}`;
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

/** A board picture as `boards/<user>/<board>/<file>`: how one is named in a drawing, whichever host stored it. */
const boardPictures = (userId: number | string) => new RegExp(`boards/${Number(userId)}/[0-9a-f-]{36}/[0-9a-f-]{36}\\.(?:jpg|png|gif|webp)`, 'g');

/**
 * This user's own board pictures named anywhere in a text. A drawing is whatever the browser sent, so nothing
 * but this exact shape is ever taken from it.
 */
export function boardPicturesIn(text: string, userId: number | string): string[] {
  return [...new Set(text.match(boardPictures(userId)) ?? [])];
}

/** Every picture stored for one board, including ones no drawing names any more. */
export async function listBoardPictures(userId: number | string, boardId: string): Promise<string[]> {
  const prefix = `boards/${Number(userId)}/${boardId}/`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const paths: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor });
      paths.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return paths;
  }
  const names = await readdir(join(process.cwd(), 'uploads', prefix)).catch(() => []);
  return names.map((name) => prefix + name);
}

/** Deletes pictures named as `boardPicturesIn` and `listBoardPictures` give them. */
export async function removeBoardPictures(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // the store takes the address or the path of a file
    await del(paths);
    return;
  }
  await Promise.all(paths.map((path) => rm(join(process.cwd(), 'uploads', path), { force: true })));
}

/** Every board picture of one account, for when the account itself is deleted. */
export async function removeAllBoardPictures(userId: number): Promise<void> {
  // anything but a real id could widen the path to everyone's pictures
  if (!Number.isInteger(userId) || userId <= 0) return;
  const prefix = `boards/${userId}/`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor });
      if (page.blobs.length) await del(page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return;
  }
  await rm(join(process.cwd(), 'uploads', prefix), { recursive: true, force: true });
}
