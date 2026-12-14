import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../common/image-store.js', async (original) => ({
  ...(await original<typeof import('../common/image-store.js')>()),
  storeImage: vi.fn(async () => 'https://files.example.test/boards/1/a.png'),
}));

const { storeImage } = await import('../common/image-store.js');
const { StudyBoardsController } = await import('./study-boards.controller.js');

// user 1 owns the board
const service = {
  findOne: async (_id: string, userId: number) => {
    if (userId !== 1) throw new NotFoundException('Board not found');
    return {};
  },
};
const controller = new StudyBoardsController(service as any);
const png = { buffer: Buffer.from('\x89PNG\r\n\x1a\nrest', 'latin1') } as Express.Multer.File;
const script = { buffer: Buffer.from('<svg onload="alert(1)">'), mimetype: 'image/png' } as Express.Multer.File;
const add = (userId: number, file?: Express.Multer.File) => controller.addImage('board', { user: { id: userId } }, file);

describe('a picture for a study board', () => {
  beforeEach(() => vi.mocked(storeImage).mockClear());

  it('is stored for the owner and answers with its address', async () => {
    await expect(add(1, png)).resolves.toEqual({ url: 'https://files.example.test/boards/1/a.png' });
    expect(storeImage).toHaveBeenCalledWith('boards', 1, png.buffer, { ext: 'png', contentType: 'image/png' }, 'board');
  });

  it("is refused for somebody else's board, and nothing is stored", async () => {
    await expect(add(2, png)).rejects.toThrow('Board not found');
    expect(storeImage).not.toHaveBeenCalled();
  });

  it('is judged by its bytes, not by the type the browser claims', async () => {
    await expect(add(1, script)).rejects.toThrow('Chỉ chấp nhận ảnh');
    await expect(add(1, undefined)).rejects.toThrow('Chỉ chấp nhận ảnh');
    expect(storeImage).not.toHaveBeenCalled();
  });
});
