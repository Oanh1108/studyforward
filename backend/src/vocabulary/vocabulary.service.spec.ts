import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VocabularyService } from './vocabulary.service.js';
import { Repository } from 'typeorm';
import { Vocabulary } from './vocabulary.entity.js';
import { UserVocabulary } from './user-vocabulary.entity.js';
import { CustomVocabulary } from './custom-vocabulary.entity.js';

describe('VocabularyService - Custom Vocabulary Bulk', () => {
  let service: VocabularyService;
  let customVocabRepo: Partial<Record<keyof Repository<CustomVocabulary>, any>>;

  beforeEach(() => {
    customVocabRepo = {
      findOne: vi.fn(),
      find: vi.fn(),
      save: vi.fn((entity) => Promise.resolve({ id: 1, ...entity })),
      create: vi.fn((data) => data as any),
      remove: vi.fn(() => Promise.resolve()),
      // existing words are looked up with a query builder; by default there are none
      createQueryBuilder: vi.fn(() => {
        const qb: any = { where: () => qb, andWhere: () => qb, getOne: () => (customVocabRepo.findOne as any)(), getMany: async () => [] };
        return qb;
      }),
    };

    service = new VocabularyService(
      {} as Repository<Vocabulary>,
      {} as Repository<UserVocabulary>,
      customVocabRepo as Repository<CustomVocabulary>,
      {
        findOne: vi.fn().mockResolvedValue({ id: 1, name: 'Test' }),
        save: vi.fn(),
      } as unknown as Repository<any>,
      {} as Repository<any>, // studySessionRepo
      { awardXp: vi.fn() } as any, // usersService
      { getVietnameseMeanings: vi.fn(), standardizePos: vi.fn(s => s) } as any, // aiService
    );
  });

  it('should add multiple custom words successfully', async () => {
    (customVocabRepo.findOne as any).mockResolvedValue(null);

    const items = [
      { word: 'apple', meaning: 'quả táo', example: 'I like apple.' },
      { word: 'banana', meaning: 'quả chuối', example: 'Bananas are yellow.' },
    ];

    const result = await service.addCustomWordsBulk(1, 'Trái cây', items);

    expect(result.added).toBe(2);
    expect(result.updated).toBe(0);
    expect(result.success).toBe(true);
    expect(customVocabRepo.save).toHaveBeenCalledTimes(2);
  });

  it('should update existing word if already present', async () => {
    (customVocabRepo.findOne as any).mockResolvedValueOnce({
      id: 10,
      userId: 1,
      word: 'apple',
      listName: 'Old List',
      meaning: 'old meaning',
    });

    const items = [
      { word: 'apple', meaning: 'táo mới', example: 'Fresh apple' },
    ];

    const result = await service.addCustomWordsBulk(1, 'Danh sách mới', items);

    expect(result.added).toBe(0);
    expect(result.updated).toBe(1);
    expect(result.success).toBe(true);
  });

  const reviewing = (rows: any[]) => {
    (customVocabRepo.createQueryBuilder as any).mockImplementation(() => {
      const qb: any = { where: () => qb, andWhere: () => qb, getOne: async () => null, getMany: async () => rows };
      return qb;
    });
  };

  // a saved word's schedule fields, as the database holds them
  const saved = (extra: Record<string, unknown> = {}) => ({
    id: 3, word: 'success', stage: 1, status: 'new', intervalDays: 1,
    fsrsState: 0, fsrsDifficulty: 0, fsrsStability: 0, fsrsReps: 0, fsrsLapses: 0,
    fsrsElapsedDays: 0, fsrsScheduledDays: 0, fsrsLearningSteps: 0, lastReviewedAt: null as Date | null, nextReviewAt: null as Date | null,
    ...extra,
  });
  const daysFromNow = (days: number) => new Date(Date.now() + days * 86400000);

  it('a review updates the word already saved instead of adding a copy, through the scheduler', async () => {
    const row = saved();
    reviewing([row]);

    await service.recordWordLearning(1, { word: 'Success', isCorrect: true });

    expect(customVocabRepo.create).not.toHaveBeenCalled();
    // a new word answered right starts its learning steps: it is due again within minutes, not days
    expect(row).toMatchObject({ status: 'learning', fsrsState: 1, fsrsReps: 1 });
    expect(row.nextReviewAt!.getTime() - Date.now()).toBeLessThan(15 * 60000);
  });

  it('an answer can be taken back with the snapshot the study call returned', async () => {
    const row = saved({ fsrsState: 2, fsrsReps: 5, fsrsStability: 12, fsrsDifficulty: 5, fsrsScheduledDays: 12, status: 'learning', intervalDays: 12, stage: 3, lastReviewedAt: daysFromNow(-12), nextReviewAt: daysFromNow(-1) });
    (customVocabRepo.findOne as any).mockResolvedValue(row);

    const answered: any = await service.recordCustomWordStudy(1, 3, 1);
    expect(row.fsrsState).toBe(3); // forgotten: relearning
    expect(answered.previous).toMatchObject({ fsrsState: 2, fsrsReps: 5, stage: 3, status: 'learning' });

    await service.undoCustomWordStudy(1, 3, JSON.parse(JSON.stringify(answered.previous)));
    expect(row).toMatchObject({ fsrsState: 2, fsrsReps: 5, fsrsLapses: 0, fsrsScheduledDays: 12, stage: 3, intervalDays: 12 });
    expect(row.nextReviewAt!.getTime()).toBeLessThan(Date.now());
  });

  it('refuses an undo snapshot that is incomplete or out of range', async () => {
    (customVocabRepo.findOne as any).mockResolvedValue(saved());
    await expect(service.undoCustomWordStudy(1, 3, { fsrsState: 9 })).rejects.toThrow();
    await expect(service.undoCustomWordStudy(1, 3, null)).rejects.toThrow();
    expect(customVocabRepo.save).not.toHaveBeenCalled();
  });

  it('a right answer does not move a word that is not due yet', async () => {
    const due = daysFromNow(40);
    const row = saved({ fsrsState: 2, fsrsReps: 5, fsrsStability: 40, fsrsDifficulty: 5, fsrsScheduledDays: 40, status: 'mastered', intervalDays: 40, lastReviewedAt: daysFromNow(-1), nextReviewAt: due });
    reviewing([row]);

    const result = await service.recordWordLearning(1, { word: 'success', isCorrect: true });

    expect(row.nextReviewAt).toBe(due);
    expect(row.fsrsReps).toBe(5);
    expect(customVocabRepo.save).not.toHaveBeenCalled();
    expect(result.message).toMatch(/giữ nguyên/);
  });

  it('a mistake always counts, even for a word that is not due', async () => {
    const row = saved({ fsrsState: 2, fsrsReps: 5, fsrsStability: 40, fsrsDifficulty: 5, fsrsScheduledDays: 40, status: 'mastered', intervalDays: 40, lastReviewedAt: daysFromNow(-1), nextReviewAt: daysFromNow(40) });
    reviewing([row]);

    await service.recordWordLearning(1, { word: 'success', isCorrect: false });

    expect(row).toMatchObject({ fsrsState: 3, fsrsLapses: 1, status: 'learning' }); // relearning
    expect(row.nextReviewAt!.getTime() - Date.now()).toBeLessThan(15 * 60000);
  });

  it('should delete custom word if owned by user', async () => {
    (customVocabRepo.findOne as any).mockResolvedValueOnce({
      id: 5,
      userId: 1,
      word: 'test',
    });

    const result = await service.deleteCustomWord(1, 5);
    expect(result.success).toBe(true);
    expect(customVocabRepo.remove).toHaveBeenCalled();
  });

  it('a folder says how many of its words are mastered, and counts a new word as an update', async () => {
    const renamed = new Date('2026-01-01');
    const added = new Date('2026-03-01');
    const folders = [{ id: 1, name: 'A', updatedAt: renamed }, { id: 2, name: 'B', updatedAt: renamed }];
    (service as any).folderRepo.find = vi.fn().mockResolvedValue(folders);
    (customVocabRepo.createQueryBuilder as any).mockImplementation(() => {
      const qb: any = {
        select: () => qb, addSelect: () => qb, where: () => qb, andWhere: () => qb, groupBy: () => qb, setParameter: () => qb,
        getRawMany: async () => [{ folderId: 1, count: '4', mastered: '3', lastAddedAt: added }, { folderId: null, count: '2', mastered: '0', lastAddedAt: added }],
      };
      return qb;
    });

    const result = await service.getFolders(1);

    expect(result.folders[0]).toMatchObject({ wordCount: 4, masteredCount: 3, updatedAt: added });
    expect(result.folders[1]).toMatchObject({ wordCount: 0, masteredCount: 0, updatedAt: renamed });
    expect(result.unassignedCount).toBe(2);
  });
});

describe('VocabularyService - XP from study sessions', () => {
  const build = (xpAlready: number) => {
    const saved: any[] = [];
    const sessionRepo: any = {
      findOne: vi.fn(async () => null),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => (saved.push(x), { id: 1, ...x })),
      createQueryBuilder: vi.fn(() => {
        const qb: any = { select: () => qb, where: () => qb, andWhere: () => qb, getRawOne: async () => ({ sum: String(xpAlready) }) };
        return qb;
      }),
    };
    const usersService = { logActivity: vi.fn(), getUserStats: vi.fn(async () => ({})) };
    const service = new VocabularyService(
      {} as never, {} as never, {} as never, {} as never, sessionRepo, usersService as never, {} as never,
    );
    return { service, saved, usersService };
  };
  const session = (n: number) => ({ sessionId: `s${n}`, mode: 'game', totalWords: 2000, correctCount: 2000, durationSeconds: 3600 });

  it('pays what the session earned while the day still has room', async () => {
    const { service } = build(0);
    const res = await service.completeStudySession(1, { ...session(1), totalWords: 10, correctCount: 10 });
    expect(res.xpEarned).toBe(10 * 2 + 5 + 10);
  });

  it('stops paying at the daily limit, however large the reported session is', async () => {
    const { service, usersService } = build(0);
    const first = await service.completeStudySession(1, session(1));
    expect(first.xpEarned).toBe(2000);
    const { service: later } = build(1990);
    const second = await later.completeStudySession(1, session(2));
    expect(second.xpEarned).toBe(10);
    const { service: over, usersService: u3 } = build(2000);
    const third = await over.completeStudySession(1, session(3));
    expect(third.xpEarned).toBe(0);
    expect(usersService.logActivity).toHaveBeenCalled();
    expect(u3.logActivity).toHaveBeenCalledTimes(1); // the minutes and words are still counted
  });
});
