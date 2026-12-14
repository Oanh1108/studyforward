import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudyBoard } from './study-board.entity.js';
import { boardPicturesIn, listBoardPictures, removeBoardPictures } from '../common/image-store.js';

@Injectable()
export class StudyBoardsService {
  constructor(
    @InjectRepository(StudyBoard)
    private studyBoardRepository: Repository<StudyBoard>,
  ) {}

  async findAllByUser(userId: string): Promise<StudyBoard[]> {
    return this.studyBoardRepository.find({
      where: { userId },
      order: { updatedAt: 'DESC' },
      select: { id: true, name: true, updatedAt: true, createdAt: true }
    });
  }

  async findOne(id: string, userId: string): Promise<StudyBoard> {
    const board = await this.studyBoardRepository.findOne({ where: { id, userId } });
    if (!board) throw new NotFoundException('Board not found');
    return board;
  }

  async create(userId: string, name: string): Promise<StudyBoard> {
    const board = this.studyBoardRepository.create({
      userId,
      name,
      data: {}
    });
    return this.studyBoardRepository.save(board);
  }

  /** Saves the drawing. Only the saved version may be replaced: a stale one means another tab or device saved first. */
  async updateData(id: string, userId: string, data: unknown, version?: number): Promise<StudyBoard> {
    const board = await this.findOne(id, userId);
    if (version !== undefined && board.version !== version) {
      throw new ConflictException('Bảng đã được lưu ở nơi khác. Hãy tải lại bản mới.');
    }
    board.data = data;
    return this.studyBoardRepository.save(board);
  }
  
  async updateName(id: string, userId: string, name: string): Promise<StudyBoard> {
    const board = await this.findOne(id, userId);
    board.name = name;
    return this.studyBoardRepository.save(board);
  }

  async remove(id: string, userId: string): Promise<void> {
    const board = await this.findOne(id, userId);
    const drawing = JSON.stringify(board.data ?? {});
    await this.studyBoardRepository.remove(board);
    // the board is gone either way; a file left behind must not turn that into an error
    await this.removePictures(id, userId, drawing).catch((error) => console.warn('Could not clear the pictures of a board:', error));
  }

  /** The deleted board's pictures, except those another board still shows (a picture can be copied across). */
  private async removePictures(boardId: string, userId: string, drawing: string): Promise<void> {
    const candidates = new Set([...(await listBoardPictures(userId, boardId)), ...boardPicturesIn(drawing, userId)]);
    if (candidates.size === 0) return;
    const others = await this.studyBoardRepository.find({ where: { userId }, select: { id: true, data: true } });
    for (const other of others) {
      if (other.id === boardId) continue;
      for (const used of boardPicturesIn(JSON.stringify(other.data ?? {}), userId)) candidates.delete(used);
    }
    await removeBoardPictures([...candidates]);
  }
}
