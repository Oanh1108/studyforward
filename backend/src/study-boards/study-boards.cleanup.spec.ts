import { existsSync } from 'fs';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { removeAllBoardPictures, storeImage } from '../common/image-store.js';
import { StudyBoardsService } from './study-boards.service.js';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const png = { ext: 'png', contentType: 'image/png' };

/** Real files in a throwaway folder, the way a developer's machine keeps them. */
let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'boards-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', '');
  vi.stubEnv('DATABASE_URL', '');
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

const put = (userId: number, boardId: string) => storeImage('boards', userId, Buffer.from('x'), png, boardId);
const onDisk = (url: string) => existsSync(join(root, url.slice(url.indexOf('/uploads/'))));
const drawing = (...urls: string[]) => ({ store: urls.map((src) => ({ props: { src } })) });

function service(boards: { id: string; userId: number; data: unknown }[]) {
  const rows = [...boards];
  return new StudyBoardsService({
    findOne: async ({ where }: any) => rows.find((r) => r.id === where.id && r.userId === where.userId) ?? null,
    find: async ({ where }: any) => rows.filter((r) => r.userId === where.userId),
    remove: async (row: any) => rows.splice(rows.indexOf(row), 1),
  } as any);
}

describe('deleting an account', () => {
  it('clears every board picture of that account and nobody else', async () => {
    const mine = [await put(1, A), await put(1, B)];
    const theirs = await put(12, A); // an id that only starts the same
    await removeAllBoardPictures(1);
    expect([...mine.map(onDisk), onDisk(theirs)]).toEqual([false, false, true]);
  });

  it('does nothing without a real id', async () => {
    const picture = await put(1, A);
    for (const id of [NaN, 0, -1, 1.5, undefined as any]) await removeAllBoardPictures(id);
    expect(onDisk(picture)).toBe(true);
  });
});

describe('deleting a study board', () => {
  it('clears its pictures, also one the drawing no longer names', async () => {
    const shown = await put(1, A);
    const dropped = await put(1, A);
    const other = await put(1, B);
    await service([{ id: A, userId: 1, data: drawing(shown) }, { id: B, userId: 1, data: drawing(other) }]).remove(A, 1 as any);
    expect([onDisk(shown), onDisk(dropped), onDisk(other)]).toEqual([false, false, true]);
  });

  it('keeps a picture that was copied to another board, until that one goes too', async () => {
    const shared = await put(1, A);
    const boards = service([{ id: A, userId: 1, data: drawing(shared) }, { id: B, userId: 1, data: drawing(shared) }]);
    await boards.remove(A, 1 as any);
    expect(onDisk(shared)).toBe(true);
    await boards.remove(B, 1 as any);
    expect(onDisk(shared)).toBe(false);
  });

  it("never touches another user's file, whatever the drawing claims", async () => {
    const theirs = await put(2, B);
    const sneaky = drawing(theirs, 'http://x/uploads/boards/1/../2/' + B + '/a.png', 'http://x/uploads/avatars/me.png');
    await service([{ id: A, userId: 1, data: sneaky }]).remove(A, 1 as any);
    expect(onDisk(theirs)).toBe(true);
  });

  it('deletes nothing for a board that is not the caller’s', async () => {
    const picture = await put(1, A);
    await expect(service([{ id: A, userId: 1, data: drawing(picture) }]).remove(A, 2 as any)).rejects.toThrow('Board not found');
    expect(onDisk(picture)).toBe(true);
  });
});
