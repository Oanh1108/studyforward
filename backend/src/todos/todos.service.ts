import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TodoItem } from './todo.entity.js';

// The request body is whatever the sender likes. `id` or `userId` in it would let `save` write
// over another person's row, so only these fields are ever taken from it.
const EDITABLE = ['title', 'note', 'dueDate', 'priority', 'isCompleted', 'linkedType', 'linkedId'] as const;

function editable(data: Partial<TodoItem> | undefined): Partial<TodoItem> {
  return Object.fromEntries(EDITABLE.filter((key) => data?.[key] !== undefined).map((key) => [key, data?.[key]]));
}

@Injectable()
export class TodosService {
  constructor(
    @InjectRepository(TodoItem)
    private todosRepo: Repository<TodoItem>,
  ) {}

  async createTodo(userId: number, data: Partial<TodoItem>) {
    const todo = this.todosRepo.create({ ...editable(data), userId });
    return this.todosRepo.save(todo);
  }

  async getMyTodos(userId: number) {
    return this.todosRepo.find({
      where: { userId },
      order: { isCompleted: 'ASC', dueDate: 'ASC', createdAt: 'DESC' }
    });
  }

  async updateTodo(userId: number, id: number, data: Partial<TodoItem>) {
    const todo = await this.todosRepo.findOne({ where: { id, userId } });
    if (!todo) throw new NotFoundException('Công việc không tồn tại');
    Object.assign(todo, editable(data));
    return this.todosRepo.save(todo);
  }

  async deleteTodo(userId: number, id: number) {
    const todo = await this.todosRepo.findOne({ where: { id, userId } });
    if (!todo) throw new NotFoundException('Công việc không tồn tại');
    await this.todosRepo.remove(todo);
    return { success: true };
  }
}
