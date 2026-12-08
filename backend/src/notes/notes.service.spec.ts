import { describe, expect, it, vi } from 'vitest';
import { NotesService, noteFields } from './notes.service.js';

describe('notes', () => {
  it('ignores an id or an owner sent by the browser', async () => {
    const repo = { create: vi.fn((row) => row), save: vi.fn(async (row) => row) };
    const saved = await new NotesService(repo as never).createNote(7, { id: 1, userId: 99, content: 'ghi nhớ', createdAt: new Date(0) } as never);
    expect(saved).toMatchObject({ userId: 7, content: 'ghi nhớ' });
    expect(saved).not.toHaveProperty('id');
    expect(saved).not.toHaveProperty('createdAt');
  });

  it('keeps where the note belongs', () => {
    expect(noteFields({ content: 'x', targetType: 'video', targetId: 'abcdefghijk', timestamp: 19, targetName: 'Taking a taxi' })).toEqual({
      content: 'x', targetType: 'video', targetId: 'abcdefghijk', timestamp: 19, targetName: 'Taking a taxi',
    });
  });

  it('refuses an empty note', () => {
    for (const content of ['', '   ', undefined, 5]) expect(() => noteFields({ content })).toThrow();
  });

  it('does not match some other note when the id is not a number', async () => {
    const repo = { findOne: vi.fn() };
    await expect(new NotesService(repo as never).deleteNote(7, Number('x'))).rejects.toMatchObject({ status: 404 });
    expect(repo.findOne).not.toHaveBeenCalled();
  });
});
