import { Test, TestingModule } from '@nestjs/testing';
import { StudyBoardsController } from './study-boards.controller.js';
import { StudyBoardsService } from './study-boards.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

describe('StudyBoardsController', () => {
  let controller: StudyBoardsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudyBoardsController],
      providers: [{ provide: StudyBoardsService, useValue: {} }],
    })
      // the real guard needs the whole auth module
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StudyBoardsController>(StudyBoardsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
