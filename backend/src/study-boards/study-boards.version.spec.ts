import { describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { StudyBoardsService } from './study-boards.service.js';
import { BoardDataDto, BoardNameDto } from './study-boards.dto.js';

function serviceWith(board: { id: string; userId: string; version: number; data: unknown }) {
  const repo = { findOne: vi.fn().mockResolvedValue(board), save: vi.fn(async (b) => ({ ...b, version: b.version + 1 })) };
  return { service: new StudyBoardsService(repo as never), repo };
}

describe('saving a drawing', () => {
  it('accepts the current version and returns the next one', async () => {
    const { service } = serviceWith({ id: 'b', userId: 'u', version: 3, data: {} });
    const saved = await service.updateData('b', 'u', { shapes: 1 }, 3);
    expect(saved.version).toBe(4);
    expect(saved.data).toEqual({ shapes: 1 });
  });

  it('refuses a stale version with 409 and saves nothing', async () => {
    const { service, repo } = serviceWith({ id: 'b', userId: 'u', version: 5, data: {} });
    await expect(service.updateData('b', 'u', { shapes: 1 }, 4)).rejects.toBeInstanceOf(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('a version of 0 is no longer a way around the check', async () => {
    const { service } = serviceWith({ id: 'b', userId: 'u', version: 5, data: {} });
    await expect(service.updateData('b', 'u', {}, 0)).rejects.toBeInstanceOf(ConflictException);
  });

  it('still saves when the client sends no version', async () => {
    const { service } = serviceWith({ id: 'b', userId: 'u', version: 5, data: {} });
    await expect(service.updateData('b', 'u', {})).resolves.toBeTruthy();
  });
});

describe('board DTOs', () => {
  it('trims the name and refuses an empty or very long one', async () => {
    expect(plainToInstance(BoardNameDto, { name: '  Bảng A  ' }).name).toBe('Bảng A');
    expect(await validate(plainToInstance(BoardNameDto, { name: '   ' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(BoardNameDto, { name: 'x'.repeat(256) }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(BoardNameDto, {}))).not.toHaveLength(0);
  });

  it('needs an object as the drawing', async () => {
    expect(await validate(plainToInstance(BoardDataDto, { data: {}, version: 2 }))).toHaveLength(0);
    expect(await validate(plainToInstance(BoardDataDto, { version: 2 }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(BoardDataDto, { data: 'x' }))).not.toHaveLength(0);
  });
});
