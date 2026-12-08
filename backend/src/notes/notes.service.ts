import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { StudyNote } from './note.entity.js';

const MAX_CONTENT = 10000;

/**
 * Only what a learner may choose. The request body is not validated upstream: saved as it comes, an "id" in it would
 * overwrite somebody else's note.
 */
export function noteFields(data: any) {
  const content = typeof data?.content === 'string' ? data.content.slice(0, MAX_CONTENT) : '';
  if (!content.trim()) throw new BadRequestException('Ghi chú đang trống.');
  const text = (value: unknown) => (typeof value === 'string' && value ? value.slice(0, 200) : undefined);
  return {
    content,
    targetType: text(data.targetType),
    targetId: text(data.targetId),
    targetName: text(data.targetName),
    timestamp: Number.isInteger(data.timestamp) && data.timestamp >= 0 ? (data.timestamp as number) : undefined,
  };
}

@Injectable()
export class NotesService {
  constructor(
    @InjectRepository(StudyNote)
    private notesRepo: Repository<StudyNote>,
  ) {}

  async createNote(userId: number, data: Partial<StudyNote>) {
    const note = this.notesRepo.create({ ...noteFields(data), userId });
    return this.notesRepo.save(note);
  }

  async getMyNotes(userId: number, search?: string) {
    if (search) {
      return this.notesRepo.find({
        where: [
          { userId, content: Like(`%${search}%`) },
          { userId, targetName: Like(`%${search}%`) }
        ],
        order: { createdAt: 'DESC' }
      });
    }
    return this.notesRepo.find({ where: { userId }, order: { createdAt: 'DESC' } });
  }

  async updateNote(userId: number, id: number, content: string) {
    const checked = noteFields({ content }).content;
    const note = await this.owned(userId, id);
    note.content = checked;
    return this.notesRepo.save(note);
  }

  /** A NaN or missing id would be dropped from the query and match some other note of this account. */
  private async owned(userId: number, id: number) {
    const note = Number.isInteger(id) ? await this.notesRepo.findOne({ where: { id, userId } }) : null;
    if (!note) throw new NotFoundException('Ghi chú không tồn tại');
    return note;
  }

  async deleteNote(userId: number, id: number) {
    const note = await this.owned(userId, id);
    await this.notesRepo.remove(note);
    return { success: true };
  }
}
