import { describe, expect, it } from 'vitest';
import { TodosService } from './todos.service.js';

// keeps what was saved, the way a repository would
function setup() {
  const saved: any[] = [];
  const repo = {
    create: (data: any) => ({ ...data }),
    save: async (todo: any) => (saved.push(todo), todo),
    findOne: async ({ where }: any) =>
      where.id === 7 && where.userId === 1 ? { id: 7, userId: 1, title: 'Cũ', note: 'ghi chú', isCompleted: false } : null,
  };
  return { service: new TodosService(repo as any), saved };
}

// what a hand-made request could carry: another row, another owner
const forged = { id: 99, userId: 2, createdAt: '2000-01-01', updatedAt: '2000-01-01' };

describe('TodosService', () => {
  it('creates a new row for the caller, whatever id or owner the request names', async () => {
    const { service, saved } = setup();
    await service.createTodo(1, { ...forged, title: 'Mới', priority: 'high' } as any);
    expect(saved[0]).toEqual({ title: 'Mới', priority: 'high', userId: 1 });
  });

  it('cannot turn an update of one row into a write on another', async () => {
    const { service, saved } = setup();
    await service.updateTodo(1, 7, { ...forged, title: 'Mới' } as any);
    expect(saved[0]).toEqual({ id: 7, userId: 1, title: 'Mới', note: 'ghi chú', isCompleted: false });
  });

  it('keeps every field the app edits, including clearing the due date', async () => {
    const { service, saved } = setup();
    const changes = { title: 'A', note: '', dueDate: null, priority: 'low', isCompleted: true, linkedType: 'path', linkedId: '3' };
    await service.updateTodo(1, 7, changes as any);
    expect(saved[0]).toEqual({ id: 7, userId: 1, ...changes });
  });

  it('refuses a row that belongs to someone else', async () => {
    const { service, saved } = setup();
    await expect(service.updateTodo(2, 7, { title: 'x' })).rejects.toThrow('Công việc không tồn tại');
    expect(saved).toHaveLength(0);
  });
});
