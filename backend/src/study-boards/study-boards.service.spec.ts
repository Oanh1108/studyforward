import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StudyBoardsService } from './study-boards.service.js';
import { StudyBoard } from './study-board.entity.js';

describe('StudyBoardsService', () => {
  let service: StudyBoardsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StudyBoardsService, { provide: getRepositoryToken(StudyBoard), useValue: {} }],
    }).compile();

    service = module.get<StudyBoardsService>(StudyBoardsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
