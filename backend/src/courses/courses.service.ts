import { isDeepStrictEqual } from 'node:util';
import { Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Lesson, CourseLevel, SkillType } from './lesson.entity.js';
import { BOOK_LESSONS, BOOK_LESSON_CONTENT } from './book-lessons.js';
import { DEFAULT_LESSON_CONTENT } from './lesson-content.js';
import { UserLessonProgress } from './user-lesson-progress.entity.js';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { dayKey } from '../common/day.js';
import { addStudyMinutes } from '../common/study-hours.js';
import { creditStars, streakBonus } from '../companion/companion.logic.js';

const BASE_LESSONS: Partial<Lesson>[] = [
  {
    id: 'les-1',
    unit: 1,
    title: 'Self-Introduction & Elevator Pitch',
    subtitle: 'Giới thiệu bản thân ấn tượng trong 30 giây',
    durationMin: 10,
    xpReward: 30,
    skill: 'speaking',
    level: 'B1',
    language: 'en',
    orderIndex: 1,
  },
  {
    id: 'les-2',
    unit: 1,
    title: 'Email Etiquette for Daily Work',
    subtitle: 'Viết email chuyên nghiệp, súc tích và lịch sự',
    durationMin: 12,
    xpReward: 40,
    skill: 'writing',
    level: 'B1',
    language: 'en',
    orderIndex: 2,
  },
  {
    id: 'les-3',
    unit: 2,
    title: 'Workplace Negotiation & Compromise',
    subtitle: 'Thương lượng điều khoản và tìm tiếng nói chung',
    durationMin: 15,
    xpReward: 50,
    skill: 'listening',
    level: 'B1',
    language: 'en',
    orderIndex: 3,
  },
  {
    id: 'les-4',
    unit: 2,
    title: 'Mastering Conditionals in Business',
    subtitle: 'Ngữ pháp câu điều kiện loại 2, 3 và hỗn hợp',
    durationMin: 14,
    xpReward: 45,
    skill: 'grammar',
    level: 'B1',
    language: 'en',
    orderIndex: 4,
  },
  {
    id: 'les-5',
    unit: 3,
    title: 'Essential Marketing & Sales Collocations',
    subtitle: 'Bộ 25 cụm từ vàng trong tiếp thị và bán hàng',
    durationMin: 12,
    xpReward: 35,
    skill: 'vocab',
    level: 'B1',
    language: 'en',
    orderIndex: 5,
  },
  {
    id: 'les-6',
    unit: 3,
    title: 'Handling Complaints & Angry Customers',
    subtitle: 'Xử lý khéo léo tình huống khiếu nại qua điện thoại',
    durationMin: 16,
    xpReward: 50,
    skill: 'speaking',
    level: 'B2',
    language: 'en',
    orderIndex: 6,
  },
  {
    id: 'les-a1-1',
    unit: 1,
    title: 'Greetings & Common Expressions',
    subtitle: 'Chào hỏi tự tin và làm quen bước đầu',
    durationMin: 8,
    xpReward: 25,
    skill: 'speaking',
    level: 'A1',
    language: 'en',
    orderIndex: 7,
  },
  {
    id: 'les-a1-2',
    unit: 1,
    title: 'Everyday Objects & Numbers',
    subtitle: 'Từ vựng đồ vật quen thuộc và số đếm cơ bản',
    durationMin: 9,
    xpReward: 25,
    skill: 'vocab',
    level: 'A1',
    language: 'en',
    orderIndex: 8,
  },
  {
    id: 'les-a1-3',
    unit: 2,
    title: 'Present Simple & To Be',
    subtitle: 'Nắm chắc động từ To Be và thì hiện tại đơn',
    durationMin: 10,
    xpReward: 30,
    skill: 'grammar',
    level: 'A1',
    language: 'en',
    orderIndex: 9,
  },
  {
    id: 'les-a1-4',
    unit: 2,
    title: 'Ordering Food & Shopping',
    subtitle: 'Nghe hiểu và gọi món tại nhà hàng, quán cà phê',
    durationMin: 10,
    xpReward: 30,
    skill: 'listening',
    level: 'A1',
    language: 'en',
    orderIndex: 10,
  },
  {
    id: 'les-a2-1',
    unit: 1,
    title: 'Daily Routine & Office Habits',
    subtitle: 'Mô tả thói quen làm việc và lịch trình hàng ngày',
    durationMin: 10,
    xpReward: 30,
    skill: 'speaking',
    level: 'A2',
    language: 'en',
    orderIndex: 11,
  },
  {
    id: 'les-a2-2',
    unit: 1,
    title: 'Past Simple & Storytelling',
    subtitle: 'Kể lại sự kiện đã qua bằng thì quá khứ đơn',
    durationMin: 12,
    xpReward: 35,
    skill: 'grammar',
    level: 'A2',
    language: 'en',
    orderIndex: 12,
  },
  {
    id: 'les-a2-3',
    unit: 2,
    title: 'Travel, Directions & Hotels',
    subtitle: 'Hỏi đường, đặt phòng và xử lý tình huống du lịch',
    durationMin: 12,
    xpReward: 35,
    skill: 'listening',
    level: 'A2',
    language: 'en',
    orderIndex: 13,
  },
  {
    id: 'les-a2-4',
    unit: 2,
    title: 'Short Messages & Invitations',
    subtitle: 'Đọc hiểu và viết tin nhắn hẹn gặp tự nhiên',
    durationMin: 10,
    xpReward: 30,
    skill: 'reading',
    level: 'A2',
    language: 'en',
    orderIndex: 14,
  },
  {
    id: 'les-b2-2',
    unit: 1,
    title: 'Persuasive Arguments & Opinions',
    subtitle: 'Nêu quan điểm và bảo vệ lập luận thuyết phục',
    durationMin: 15,
    xpReward: 45,
    skill: 'writing',
    level: 'B2',
    language: 'en',
    orderIndex: 15,
  },
  {
    id: 'les-b2-3',
    unit: 2,
    title: 'Reading Reports & Data Trends',
    subtitle: 'Đọc hiểu báo cáo, số liệu và xu hướng thị trường',
    durationMin: 15,
    xpReward: 50,
    skill: 'reading',
    level: 'B2',
    language: 'en',
    orderIndex: 16,
  },
  {
    id: 'les-b2-4',
    unit: 2,
    title: 'Academic & Workplace Phrasal Verbs',
    subtitle: 'Làm chủ các cụm động từ hay gặp ở trình độ B2',
    durationMin: 14,
    xpReward: 45,
    skill: 'vocab',
    level: 'B2',
    language: 'en',
    orderIndex: 17,
  },
  {
    id: 'les-biz-1',
    unit: 1,
    title: 'Executive Presentation Skills',
    subtitle: 'Thuyết trình chiến lược trước ban lãnh đạo',
    durationMin: 20,
    xpReward: 60,
    skill: 'speaking',
    level: 'Business',
    language: 'en',
    orderIndex: 18,
  },
  {
    id: 'les-biz-2',
    unit: 1,
    title: 'Leading Productive Meetings',
    subtitle: 'Điều phối cuộc họp, chốt đầu việc và tổng kết',
    durationMin: 16,
    xpReward: 55,
    skill: 'listening',
    level: 'Business',
    language: 'en',
    orderIndex: 19,
  },
  {
    id: 'les-biz-3',
    unit: 2,
    title: 'Contract & Proposal Review',
    subtitle: 'Đọc nhanh điều khoản hợp đồng và đề xuất hợp tác',
    durationMin: 18,
    xpReward: 55,
    skill: 'reading',
    level: 'Business',
    language: 'en',
    orderIndex: 20,
  },
  {
    id: 'les-biz-4',
    unit: 2,
    title: 'Executive Summary & Follow-up',
    subtitle: 'Viết báo cáo tóm tắt và email chốt kế hoạch hành động',
    durationMin: 15,
    xpReward: 50,
    skill: 'writing',
    level: 'Business',
    language: 'en',
    orderIndex: 21,
  },
];

export const INITIAL_LESSONS: Partial<Lesson>[] = [...BASE_LESSONS, ...BOOK_LESSONS];

@Injectable()
export class CoursesService implements OnModuleInit {
  constructor(
    @InjectRepository(Lesson)
    private lessonRepo: Repository<Lesson>,
    @InjectRepository(UserLessonProgress)
    private progressRepo: Repository<UserLessonProgress>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(UserActivityLog)
    private activityRepo: Repository<UserActivityLog>,
  ) {}

  async onModuleInit() {
    // Seed any missing default lessons (safe for both fresh and existing databases)
    const existing = await this.lessonRepo.find({ select: { id: true } });
    const existingIds = new Set(existing.map((l) => l.id));
    for (const item of INITIAL_LESSONS) {
      if (item.id && !existingIds.has(item.id)) {
        await this.lessonRepo.save(this.lessonRepo.create(item));
      }
    }
    await this.applyDefaultContent();
    await this.syncBookLessons();
  }

  /**
   * The lessons of the two books belong to the system, so their text follows the code: when it is corrected, the
   * lessons already in a database are corrected too (the other lessons are never touched).
   */
  private async syncBookLessons() {
    const stored = await this.lessonRepo.find({ where: BOOK_LESSONS.map((l) => ({ id: l.id as string })) });
    const byId = new Map(stored.map((l) => [l.id, l]));
    for (const item of BOOK_LESSONS) {
      const row = byId.get(item.id as string);
      const content = BOOK_LESSON_CONTENT[item.id as string] ?? null;
      if (!row) continue; // missing ones were just added above
      const same =
        row.title === item.title &&
        row.subtitle === item.subtitle &&
        row.skill === item.skill &&
        row.level === item.level &&
        row.unit === item.unit &&
        row.orderIndex === item.orderIndex &&
        row.durationMin === item.durationMin &&
        isDeepStrictEqual(row.content, content);
      if (!same) {
        await this.lessonRepo.update(row.id, {
          title: item.title,
          subtitle: item.subtitle,
          skill: item.skill,
          level: item.level,
          unit: item.unit,
          orderIndex: item.orderIndex,
          durationMin: item.durationMin,
          content,
        });
      }
    }
  }

  /** Fills in study material for seeded lessons that do not have any yet (also covers existing databases). */
  private async applyDefaultContent() {
    const lessons = await this.lessonRepo.find({ where: { content: IsNull() } });
    for (const lesson of lessons) {
      const content = DEFAULT_LESSON_CONTENT[lesson.id];
      if (content) await this.lessonRepo.update(lesson.id, { content });
    }
  }

  async getLessons(userId: number, level?: string, skill?: string, language: string = 'en') {
    const query = this.lessonRepo.createQueryBuilder('l');
    if (language) {
      query.andWhere('(l.language = :language OR l.language = :defaultLang)', { language, defaultLang: 'en' });
    }
    if (level && level !== 'Business') {
      query.andWhere('l.level = :level', { level });
    } else if (level === 'Business') {
      query.andWhere('l.level = :level', { level: 'Business' });
    }
    if (skill && skill !== 'all') {
      query.andWhere('l.skill = :skill', { skill });
    }

    query.orderBy('l.orderIndex', 'ASC');
    const lessons = await query.getMany();

    // Fetch user progress for these lessons
    const progressList = await this.progressRepo.find({
      where: { userId },
    });
    const progressMap = new Map<string, UserLessonProgress>();
    for (const p of progressList) {
      progressMap.set(p.lessonId, p);
    }

    let hasUnlockedNext = false;
    return lessons.map((l, index) => {
      const p = progressMap.get(l.id);
      if (p) {
        return {
          ...l,
          status: p.status,
          score: p.score,
          stars: p.stars,
          progress: p.progress,
        };
      }

      // Default progressive unlocking logic:
      // First lesson is unlocked/in_progress, next lessons unlocked if previous is completed
      if (index === 0 && !hasUnlockedNext) {
        return {
          ...l,
          status: 'in_progress',
          score: 0,
          stars: 0,
          progress: 0,
        };
      }

      const prevLesson = lessons[index - 1];
      const prevProgress = prevLesson ? progressMap.get(prevLesson.id) : null;
      if (prevProgress && prevProgress.status === 'completed' && !hasUnlockedNext) {
        hasUnlockedNext = true;
        return {
          ...l,
          status: 'in_progress',
          score: 0,
          stars: 0,
          progress: 0,
        };
      }

      return {
        ...l,
        status: 'locked',
        score: 0,
        stars: 0,
        progress: 0,
      };
    });
  }

  async updateProgress(userId: number, lessonId: string, progress: number) {
    let userProgress = await this.progressRepo.findOne({
      where: { userId, lessonId },
    });
    if (!userProgress) {
      userProgress = this.progressRepo.create({
        userId,
        lessonId,
        status: 'in_progress',
        progress: Math.min(100, Math.max(0, progress)),
      });
    } else {
      userProgress.progress = Math.max(userProgress.progress, Math.min(100, progress));
      if (userProgress.status === 'locked') {
        userProgress.status = 'in_progress';
      }
    }
    return this.progressRepo.save(userProgress);
  }

  async completeLesson(userId: number, lessonId: string, score: number = 100, stars: number = 3) {
    const lesson = await this.lessonRepo.findOne({ where: { id: lessonId } });
    if (!lesson) {
      throw new NotFoundException(`Lesson not found: ${lessonId}`);
    }

    let userProgress = await this.progressRepo.findOne({
      where: { userId, lessonId },
    });

    const isFirstTimeCompleted = !userProgress || userProgress.status !== 'completed';

    if (!userProgress) {
      userProgress = this.progressRepo.create({
        userId,
        lessonId,
        status: 'completed',
        score,
        stars,
        progress: 100,
        completedAt: new Date(),
      });
    } else {
      userProgress.status = 'completed';
      userProgress.score = Math.max(userProgress.score, score);
      userProgress.stars = Math.max(userProgress.stars, stars);
      userProgress.progress = 100;
      if (!userProgress.completedAt) {
        userProgress.completedAt = new Date();
      }
    }
    await this.progressRepo.save(userProgress);

    // Update user stats in database
    const user = await this.userRepo.findOne({ where: { id: userId } });
    let earnedXp = 0;
    if (user) {
      // Award XP once (prevent duplicate exploit)
      if (isFirstTimeCompleted) {
        earnedXp = lesson.xpReward || 30;
        user.xpPoints = (user.xpPoints || 0) + earnedXp;
      }

      // Add minutes and total hours
      const studyMins = lesson.durationMin || 10;
      user.todayMinutes = (user.todayMinutes || 0) + studyMins;
      user.totalHours = addStudyMinutes(user.totalHours, studyMins);

      // Calculate streak
      const todayStr = dayKey();
      const yesterday = dayKey(Date.now() - 86400000);
      const firstToday = user.lastActiveDate !== todayStr;

      if (!user.lastActiveDate || user.lastActiveDate === '') {
        user.streakDays = 1;
      } else if (user.lastActiveDate === yesterday) {
        user.streakDays = (user.streakDays || 0) + 1;
      } else if (user.lastActiveDate !== todayStr) {
        user.streakDays = 1;
      }
      user.lastActiveDate = todayStr;
      // Stars only the first time a lesson is finished: doing the same one again must not be a way to farm them.
      if (isFirstTimeCompleted) {
        creditStars(user, studyMins);
        user.stars = (user.stars || 0) + streakBonus(user.streakDays, firstToday);
      }

      await this.userRepo.save(user);

      // Record daily activity log
      let activity = await this.activityRepo.findOne({
        where: { userId, date: todayStr },
      });
      if (!activity) {
        activity = this.activityRepo.create({
          userId,
          date: todayStr,
          minutes: studyMins,
          xpEarned: earnedXp,
          wordsLearned: 0,
        });
      } else {
        activity.minutes += studyMins;
        activity.xpEarned += earnedXp;
      }
      await this.activityRepo.save(activity);
    }

    return {
      success: true,
      lessonId,
      earnedXp,
      isFirstTimeCompleted,
      totalXp: user?.xpPoints || 0,
      streakDays: user?.streakDays || 1,
    };
  }
}
