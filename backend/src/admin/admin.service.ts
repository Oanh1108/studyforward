import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThan, Repository, type EntityManager, MoreThanOrEqual } from 'typeorm';
import { FocusSession } from '../focus/focus.entity.js';
import { User, UserRole } from '../users/user.entity.js';
import { AdminLog, AdminAction } from './admin-log.entity.js';
import { SiteSetting } from './site-setting.entity.js';
import { parseYoutubeId, sanitizeMusic, type HolidayMusic } from './site-theme.util.js';
import { Vocabulary, CourseType } from '../vocabulary/vocabulary.entity.js';
import { CustomVocabulary } from '../vocabulary/custom-vocabulary.entity.js';
import { VocabularyFolder } from '../vocabulary/vocabulary-folder.entity.js';
import { UserVocabulary } from '../vocabulary/user-vocabulary.entity.js';
import { removeAllBoardPictures, removeStoredImage } from '../common/image-store.js';
import { purgeUserData } from './user-data.js';
import type { CreateCurriculumWordDto, UpdateCurriculumWordDto } from './dto/admin.dto.js';

/** Escapes backslash, % and _ so an ILIKE search term is matched literally (Postgres escapes with a backslash). */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface AdminUserListItem {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isLocked: boolean;
  goal: number;
  createdAt: Date;
  updatedAt?: Date;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(AdminLog)
    private logRepo: Repository<AdminLog>,
    @InjectRepository(SiteSetting)
    private settingRepo: Repository<SiteSetting>,
    @InjectRepository(Vocabulary)
    private vocabRepo: Repository<Vocabulary>,
    @InjectRepository(CustomVocabulary)
    private customVocabRepo: Repository<CustomVocabulary>,
    @InjectRepository(VocabularyFolder)
    private folderRepo: Repository<VocabularyFolder>,
    @InjectRepository(UserVocabulary)
    private userVocabRepo: Repository<UserVocabulary>,
    private dataSource: DataSource,
  ) {}

  // Helper to record an audit log entry
  async recordLog(
    admin: { id: number; email: string; name: string },
    action: string,
    targetType: string,
    targetId: string | number | null,
    details?: any,
    manager?: EntityManager,
  ) {
    // Inside a transaction the entry commits or rolls back with the action and a failure aborts it;
    // outside one it is best effort.
    const repo = manager ? manager.getRepository(AdminLog) : this.logRepo;
    const write = async () => {
      const log = repo.create({
        adminId: admin.id,
        adminEmail: admin.email,
        adminName: admin.name,
        action,
        targetType,
        targetId: targetId ? String(targetId) : null,
        details: details ? (typeof details === 'string' ? details : JSON.stringify(details)) : null,
      });
      await repo.save(log);
    };
    if (manager) return write();
    try {
      await write();
    } catch (err) {
      this.logger.error(`Failed to record admin log: ${err}`);
    }
  }

  // ==========================================
  // 1. STATS / OVERVIEW (AGGREGATE LEVEL ONLY)
  // ==========================================
  async getOverviewStats() {
    const [
      totalUsers,
      totalAdmins,
      totalLockedUsers,
      totalFolders,
      totalCustomWords,
      totalCurriculumWords,
    ] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { role: UserRole.ADMIN } }),
      this.userRepo.count({ where: { isLocked: true } }),
      this.folderRepo.count(),
      this.customVocabRepo.count(),
      this.vocabRepo.count(),
    ]);

    return {
      totalUsers,
      totalAdmins,
      totalLockedUsers,
      totalFolders,
      totalCustomWords,
      totalCurriculumWords,
    };
  }

  // ==========================================
  // 2. USER MANAGEMENT
  // ==========================================
  async getUsers(params: {
    search?: string;
    role?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(Number(params.page) || 1, 1);
    const limit = Math.min(Math.max(Number(params.limit) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const qb = this.userRepo.createQueryBuilder('u');

    if (params.search && params.search.trim()) {
      const kw = `%${escapeLike(params.search.trim())}%`;
      qb.andWhere('(u.name ILIKE :kw OR u.email ILIKE :kw)', { kw });
    }

    if (params.role && params.role !== 'all') {
      qb.andWhere('u.role = :role', { role: params.role });
    }

    if (params.status && params.status !== 'all') {
      if (params.status === 'locked') {
        qb.andWhere('u.isLocked = :locked', { locked: true });
      } else if (params.status === 'active') {
        qb.andWhere('u.isLocked = :locked', { locked: false });
      }
    }

    qb.orderBy('u.createdAt', 'DESC');
    qb.skip(skip).take(limit);

    const [rawUsers, total] = await qb.getManyAndCount();

    // Sanitize user: never leak password!
    const users: AdminUserListItem[] = rawUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isLocked: u.isLocked,
      goal: u.goal,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));

    return {
      users,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Locks every admin row for the rest of the transaction and returns how many are active.
   * Without the lock two admins demoting each other at once both count 2 and both succeed.
   */
  /**
   * How long each account has studied: since the viewer's midnight, over the last seven days and in all. For the
   * admin's eyes only; the public study room shows no such totals per person.
   */
  async getStudyReport(params: { since?: unknown; search?: string; page?: number; limit?: number }, now = Date.now()) {
    const day = 86_400_000;
    const asked = Number(params.since);
    const today = Number.isFinite(asked) && asked > 0 ? Math.min(Math.max(asked, now - 2 * day), now) : now - day / 2;
    const week = today - 6 * day;
    const sessions = this.dataSource.getRepository(FocusSession);
    const [users, totals, recent] = await Promise.all([
      this.userRepo.find({ select: { id: true, name: true, email: true } }),
      sessions
        .createQueryBuilder('s')
        .select('s.userId', 'userId')
        .addSelect('SUM(s.actualMinutes)', 'minutes')
        .addSelect('COUNT(*)', 'sessions')
        .addSelect('MAX(s.createdAt)', 'last')
        .where('s.actualMinutes > 0')
        .groupBy('s.userId')
        .getRawMany<{ userId: number; minutes: string; sessions: string; last: Date }>(),
      // a day's slack in the query, then the exact cut on the values as the app reads them
      sessions.find({ where: { createdAt: MoreThanOrEqual(new Date(week - day)) } }),
    ]);

    const rows = new Map(
      users.map((u) => [u.id, { id: u.id, name: u.name, email: u.email, todayMinutes: 0, weekMinutes: 0, totalMinutes: 0, sessions: 0, lastStudiedAt: null as Date | null }]),
    );
    for (const t of totals) {
      const row = rows.get(Number(t.userId));
      if (row) Object.assign(row, { totalMinutes: Number(t.minutes), sessions: Number(t.sessions), lastStudiedAt: t.last });
    }
    for (const s of recent) {
      const row = rows.get(s.userId);
      const at = new Date(s.createdAt).getTime();
      if (!row || s.actualMinutes <= 0 || at < week) continue;
      row.weekMinutes += s.actualMinutes;
      if (at >= today) row.todayMinutes += s.actualMinutes;
    }

    const all = [...rows.values()];
    const summary = {
      learnersToday: all.filter((r) => r.todayMinutes > 0).length,
      minutesToday: all.reduce((sum, r) => sum + r.todayMinutes, 0),
      minutesWeek: all.reduce((sum, r) => sum + r.weekMinutes, 0),
    };
    const term = params.search?.trim().toLowerCase() ?? '';
    const found = all
      .filter((r) => !term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term))
      .sort((a, b) => b.todayMinutes - a.todayMinutes || b.weekMinutes - a.weekMinutes || b.totalMinutes - a.totalMinutes || a.id - b.id);
    const limit = Math.min(Math.max(Math.trunc(Number(params.limit)) || 20, 1), 100);
    const totalPages = Math.max(1, Math.ceil(found.length / limit));
    const page = Math.min(Math.max(Math.trunc(Number(params.page)) || 1, 1), totalPages);
    return { summary, users: found.slice((page - 1) * limit, page * limit), total: found.length, page, totalPages };
  }

  private async lockAdmins(manager: EntityManager): Promise<number> {
    const admins = await manager.getRepository(User).find({
      where: { role: UserRole.ADMIN },
      lock: { mode: 'pessimistic_write' },
    });
    return admins.filter((a) => !a.isLocked).length;
  }

  private async findTarget(manager: EntityManager, id: number): Promise<User> {
    const target = await manager.getRepository(User).findOne({ where: { id } });
    if (!target) throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    return target;
  }

  // Set user lock status (Lock / Unlock)
  async setUserLockStatus(
    admin: { id: number; email: string; name: string },
    targetUserId: number,
    isLocked: boolean,
  ) {
    if (isLocked && admin.id === targetUserId) {
      throw new BadRequestException('Bạn không thể tự khóa tài khoản của chính mình.');
    }
    return this.dataSource.transaction(async (manager) => {
      const activeAdmins = await this.lockAdmins(manager);
      const targetUser = await this.findTarget(manager, targetUserId);

      if (isLocked && targetUser.role === UserRole.ADMIN && !targetUser.isLocked && activeAdmins <= 1) {
        throw new BadRequestException('Không thể khóa Admin hoạt động cuối cùng của hệ thống.');
      }

      targetUser.isLocked = isLocked;
      const saved = await manager.getRepository(User).save(targetUser);

      await this.recordLog(
        admin,
        isLocked ? AdminAction.LOCK_USER : AdminAction.UNLOCK_USER,
        'user',
        targetUserId,
        { targetEmail: targetUser.email, targetName: targetUser.name },
        manager,
      );

      return {
        success: true,
        user: {
          id: saved.id,
          name: saved.name,
          email: saved.email,
          role: saved.role,
          isLocked: saved.isLocked,
        },
        message: isLocked ? 'Đã khóa tài khoản thành công' : 'Đã mở khóa tài khoản thành công',
      };
    });
  }

  // Change User Role (USER <-> ADMIN)
  async changeUserRole(
    admin: { id: number; email: string; name: string },
    targetUserId: number,
    newRole: UserRole,
  ) {
    if (!Object.values(UserRole).includes(newRole)) {
      throw new BadRequestException('Vai trò không hợp lệ (chỉ nhận admin hoặc user).');
    }
    if (newRole === UserRole.USER && admin.id === targetUserId) {
      throw new BadRequestException('Bạn không thể tự hạ quyền của chính mình.');
    }
    return this.dataSource.transaction(async (manager) => {
      const activeAdmins = await this.lockAdmins(manager);
      const targetUser = await this.findTarget(manager, targetUserId);

      if (targetUser.role === newRole) {
        return {
          success: true,
          user: {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            role: targetUser.role,
            isLocked: targetUser.isLocked,
          },
          message: 'Vai trò của tài khoản không đổi',
        };
      }

      // Demoting an admin to user: protect last active admin
      if (targetUser.role === UserRole.ADMIN && newRole === UserRole.USER && !targetUser.isLocked && activeAdmins <= 1) {
        throw new BadRequestException('Không thể hạ quyền Admin hoạt động cuối cùng của hệ thống.');
      }

      const oldRole = targetUser.role;
      targetUser.role = newRole;
      const saved = await manager.getRepository(User).save(targetUser);

      await this.recordLog(
        admin,
        AdminAction.CHANGE_ROLE,
        'user',
        targetUserId,
        { oldRole, newRole, targetEmail: targetUser.email },
        manager,
      );

      return {
        success: true,
        user: {
          id: saved.id,
          name: saved.name,
          email: saved.email,
          role: saved.role,
          isLocked: saved.isLocked,
        },
        message: `Đã thay đổi vai trò tài khoản thành ${newRole.toUpperCase()}`,
      };
    });
  }

  // Delete user: the account and everything it owns, or nothing at all
  async deleteUser(
    admin: { id: number; email: string; name: string },
    targetUserId: number,
  ) {
    if (admin.id === targetUserId) {
      throw new BadRequestException('Bạn không thể tự xóa tài khoản của chính mình.');
    }
    const removed = await this.dataSource.transaction(async (manager) => {
      const activeAdmins = await this.lockAdmins(manager);
      const targetUser = await this.findTarget(manager, targetUserId);

      if (targetUser.role === UserRole.ADMIN && !targetUser.isLocked && activeAdmins <= 1) {
        throw new BadRequestException('Không thể xóa Admin hoạt động cuối cùng của hệ thống.');
      }

      await purgeUserData(manager, targetUserId);
      await manager.getRepository(User).remove(targetUser);

      await this.recordLog(
        admin,
        'DELETE_USER',
        'user',
        targetUserId,
        { email: targetUser.email, name: targetUser.name },
        manager,
      );
      return { avatar: targetUser.avatar, coverImage: targetUser.coverImage };
    });

    // Files live outside the database, so they go only once the account is really gone.
    await removeStoredImage(removed.avatar, 'avatars', targetUserId).catch((err) =>
      this.logger.warn(`Could not remove avatar of user ${targetUserId}: ${err}`),
    );
    await removeStoredImage(removed.coverImage, 'covers', targetUserId).catch((err) =>
      this.logger.warn(`Could not remove cover of user ${targetUserId}: ${err}`),
    );
    // the boards themselves went with the account; their pictures are files
    await removeAllBoardPictures(targetUserId).catch((err) =>
      this.logger.warn(`Could not remove board pictures of user ${targetUserId}: ${err}`),
    );

    return { success: true, message: 'Đã xóa tài khoản thành công' };
  }

  // ==========================================
  // 3. CURRICULUM VOCABULARY MANAGEMENT
  // ==========================================
  async getCurriculumWords(params: {
    search?: string;
    topic?: string;
    course?: CourseType;
    language?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(Number(params.page) || 1, 1);
    const limit = Math.min(Math.max(Number(params.limit) || 15, 1), 100);
    const skip = (page - 1) * limit;

    const qb = this.vocabRepo.createQueryBuilder('v');

    if (params.language && params.language !== 'all') {
      qb.andWhere('v.language = :lang', { lang: params.language });
    }

    if (params.course) {
      qb.andWhere('v.course = :course', { course: params.course });
    }

    if (params.topic && params.topic !== 'all') {
      qb.andWhere('v.topic = :topic', { topic: params.topic });
    }

    if (params.search && params.search.trim()) {
      const kw = `%${escapeLike(params.search.trim())}%`;
      qb.andWhere('(v.word ILIKE :kw OR v.meaning ILIKE :kw OR v.pinyin ILIKE :kw OR v.kana ILIKE :kw)', { kw });
    }

    qb.orderBy('v.id', 'ASC');
    qb.skip(skip).take(limit);

    const [words, total] = await qb.getManyAndCount();

    return {
      words,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** A shared word is unique per language, course and topic, ignoring case. */
  private async assertNotDuplicate(
    word: string,
    language: string,
    course: CourseType,
    topic: string,
    exceptId?: number,
  ) {
    const qb = this.vocabRepo
      .createQueryBuilder('v')
      .where('LOWER(v.word) = LOWER(:word)', { word })
      .andWhere('v.language = :language', { language })
      .andWhere('v.course = :course', { course })
      .andWhere('v.topic = :topic', { topic });
    if (exceptId !== undefined) qb.andWhere('v.id <> :exceptId', { exceptId });
    if (await qb.getCount()) {
      throw new ConflictException(`Từ "${word}" đã có trong chủ đề này.`);
    }
  }

  async createCurriculumWord(
    admin: { id: number; email: string; name: string },
    dto: CreateCurriculumWordDto,
  ) {
    const word = dto.word?.trim();
    const meaning = dto.meaning?.trim();
    const topic = dto.topic?.trim();
    if (!word) throw new BadRequestException('Từ vựng không được để trống');
    if (!meaning) throw new BadRequestException('Nghĩa không được để trống');
    if (!topic) throw new BadRequestException('Chủ đề không được để trống');

    const language = dto.language?.trim() || 'en';
    const course = dto.course || CourseType.TOEIC;
    await this.assertNotDuplicate(word, language, course, topic);

    const item = this.vocabRepo.create({
      language,
      course,
      topic,
      word,
      meaning,
      phonetic: dto.ipa?.trim() || '',
      reading: dto.reading?.trim() || dto.ipa?.trim() || dto.pinyin?.trim() || dto.kana?.trim() || dto.romaji?.trim() || dto.romaja?.trim() || dto.thaiReading?.trim() || null,
      pinyin: dto.pinyin?.trim() || null,
      kana: dto.kana?.trim() || null,
      romaji: dto.romaji?.trim() || null,
      romaja: dto.romaja?.trim() || null,
      thaiReading: dto.thaiReading?.trim() || null,
      partOfSpeech: dto.partOfSpeech?.trim() || '',
      example: dto.exampleEn?.trim() || '',
      exampleTranslation: dto.exampleVi?.trim() || '',
      frequency: 3,
    });

    const saved = await this.vocabRepo.save(item);

    await this.recordLog(
      admin,
      AdminAction.CREATE_SHARED_VOCAB,
      'shared_vocab',
      saved.id,
      { word: saved.word, topic: saved.topic, language: saved.language },
    );

    return saved;
  }

  async updateCurriculumWord(
    admin: { id: number; email: string; name: string },
    id: number,
    dto: UpdateCurriculumWordDto,
  ) {
    const item = await this.vocabRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Không tìm thấy từ vựng dùng chung');

    const required = (value: string | undefined, label: string) => {
      if (value === undefined) return undefined;
      const text = value.trim();
      if (!text) throw new BadRequestException(`${label} không được để trống`);
      return text;
    };
    const word = required(dto.word, 'Từ vựng');
    const meaning = required(dto.meaning, 'Nghĩa');
    const topic = required(dto.topic, 'Chủ đề');

    if (word !== undefined) item.word = word;
    if (meaning !== undefined) item.meaning = meaning;
    if (topic !== undefined) item.topic = topic;
    if (dto.language !== undefined) item.language = dto.language.trim() || item.language;
    if (dto.reading !== undefined) item.reading = dto.reading.trim();
    if (dto.ipa !== undefined) item.phonetic = dto.ipa.trim();
    if (dto.pinyin !== undefined) item.pinyin = dto.pinyin.trim();
    if (dto.kana !== undefined) item.kana = dto.kana.trim();
    if (dto.romaji !== undefined) item.romaji = dto.romaji.trim();
    if (dto.romaja !== undefined) item.romaja = dto.romaja.trim();
    if (dto.thaiReading !== undefined) item.thaiReading = dto.thaiReading.trim();
    if (dto.partOfSpeech !== undefined) item.partOfSpeech = dto.partOfSpeech.trim();
    if (dto.exampleEn !== undefined) item.example = dto.exampleEn.trim();
    if (dto.exampleVi !== undefined) item.exampleTranslation = dto.exampleVi.trim();
    if (dto.course !== undefined) item.course = dto.course;

    await this.assertNotDuplicate(item.word, item.language, item.course, item.topic, item.id);
    const saved = await this.vocabRepo.save(item);

    await this.recordLog(
      admin,
      AdminAction.UPDATE_SHARED_VOCAB,
      'shared_vocab',
      saved.id,
      { word: saved.word, language: saved.language },
    );

    return saved;
  }

  async deleteCurriculumWord(
    admin: { id: number; email: string; name: string },
    id: number,
  ) {
    const item = await this.vocabRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Không tìm thấy từ vựng dùng chung');

    // Learners' review progress on this word goes with it (foreign key cascade), so say how many.
    const learnersAffected = await this.userVocabRepo.count({ where: { vocabularyId: id } });
    const wordName = item.word;
    await this.vocabRepo.remove(item);

    await this.recordLog(
      admin,
      AdminAction.DELETE_SHARED_VOCAB,
      'shared_vocab',
      id,
      { word: wordName, learnersAffected },
    );

    return {
      success: true,
      learnersAffected,
      message: learnersAffected
        ? `Đã xóa từ vựng "${wordName}" (mất tiến độ ôn của ${learnersAffected} người học)`
        : `Đã xóa từ vựng "${wordName}"`,
    };
  }

  // ==========================================
  // 4. AUDIT LOGS
  // ==========================================
  async getAuditLogs(params: { page?: number; limit?: number }) {
    const page = Math.max(Number(params.page) || 1, 1);
    const limit = Math.min(Math.max(Number(params.limit) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const [logs, total] = await this.logRepo.findAndCount({
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    return {
      logs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** Entries younger than this stay: the log must not be wiped by the people it records. */
  static readonly AUDIT_KEEP_DAYS = 90;

  /** Deletes audit entries older than AUDIT_KEEP_DAYS, and records who did it. */
  async clearAuditLogs(admin: { id: number; email: string; name: string }, now = new Date()) {
    const cutoff = new Date(now.getTime() - AdminService.AUDIT_KEEP_DAYS * 86_400_000);
    const result = await this.logRepo.delete({ createdAt: LessThan(cutoff) });
    const deleted = result.affected ?? 0;
    await this.recordLog(admin, 'CLEAR_AUDIT_LOGS', 'AUDIT_LOG', null, {
      deleted,
      olderThanDays: AdminService.AUDIT_KEEP_DAYS,
    });
    return {
      success: true,
      deleted,
      message: deleted
        ? `Đã xóa ${deleted} bản ghi cũ hơn ${AdminService.AUDIT_KEEP_DAYS} ngày`
        : `Không có bản ghi nào cũ hơn ${AdminService.AUDIT_KEEP_DAYS} ngày để xóa`,
    };
  }

  // ==========================================
  // 5. SITE & 2027 HOLIDAY THEME MANAGEMENT
  // ==========================================
  private static readonly ALLOWED_THEME_MODES = new Set([
    'auto',
    'default',
    'new_year_2027',
    'tet_2027',
    'womens_day_2027',
    'reunification_2027',
    'national_day_2027',
    'mid_autumn_2027',
    'teachers_day_2027',
    'christmas_2027',
  ]);

  private parseSiteTheme(row: SiteSetting | null): {
    mode: string;
    musicEnabled: boolean;
    customGreeting: string;
    music: HolidayMusic;
    updatedAt: string | null;
  } {
    const fallback = { mode: 'auto', musicEnabled: true, customGreeting: '', music: {} as HolidayMusic, updatedAt: null };
    if (!row) return fallback;
    try {
      const parsed = JSON.parse(row.value) as Partial<{
        mode: string;
        musicEnabled: boolean;
        customGreeting: string;
        music: unknown;
      }>;
      const mode =
        typeof parsed.mode === 'string' && AdminService.ALLOWED_THEME_MODES.has(parsed.mode)
          ? parsed.mode
          : 'auto';
      return {
        mode,
        musicEnabled: parsed.musicEnabled !== false,
        customGreeting: typeof parsed.customGreeting === 'string' ? parsed.customGreeting.slice(0, 140) : '',
        music: sanitizeMusic(parsed.music),
        updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
      };
    } catch (err) {
      this.logger.warn(`Stored site theme is unreadable, using defaults: ${err}`);
      return fallback;
    }
  }

  async getSiteTheme() {
    return this.parseSiteTheme(await this.settingRepo.findOne({ where: { key: 'site_theme' } }));
  }

  async updateSiteTheme(
    _admin: { id: number; email: string; name: string },
    input: { mode?: string; musicEnabled?: boolean; customGreeting?: string; music?: unknown },
  ) {
    if (input.mode !== undefined && !AdminService.ALLOWED_THEME_MODES.has(input.mode)) {
      throw new BadRequestException('Chế độ giao diện lễ hội không hợp lệ.');
    }
    // Read, merge and write under a row lock so two admins saving at once cannot overwrite each other.
    // Not written to the audit log on purpose: it fires on every save and drowned out real actions.
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SiteSetting);
      const current = this.parseSiteTheme(
        await repo.findOne({ where: { key: 'site_theme' }, lock: { mode: 'pessimistic_write' } }),
      );
      const mode = input.mode !== undefined ? input.mode : current.mode;
      const musicEnabled = input.musicEnabled !== undefined ? Boolean(input.musicEnabled) : current.musicEnabled;
      const customGreeting =
        input.customGreeting !== undefined
          ? String(input.customGreeting).trim().slice(0, 140)
          : current.customGreeting;
      // Only the holidays that were sent change; a holiday sent as an empty list plays no music at all,
      // and one that is absent from the saved map uses the built-in playlist.
      const music: HolidayMusic =
        input.music !== undefined ? { ...current.music, ...sanitizeMusic(input.music) } : current.music;

      await repo.save(repo.create({ key: 'site_theme', value: JSON.stringify({ mode, musicEnabled, customGreeting, music }) }));
      return this.parseSiteTheme(await repo.findOne({ where: { key: 'site_theme' } }));
    });
  }

  /** Checks a YouTube video through its public oEmbed endpoint: it must exist and allow embedding. */
  async lookupYoutubeVideo(input: string): Promise<{ id: string; title: string; author: string }> {
    const id = parseYoutubeId(input);
    if (!id) throw new BadRequestException('Link YouTube chưa đúng định dạng.');
    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
        { signal: AbortSignal.timeout(10_000) },
      );
      if (res.status === 401 || res.status === 403) {
        throw new BadRequestException('Video này không cho phép nhúng nên không phát nền được.');
      }
      if (!res.ok) throw new BadRequestException('Không tìm thấy video này trên YouTube.');
      const data = (await res.json()) as { title?: string; author_name?: string };
      return { id, title: (data.title ?? id).slice(0, 140), author: data.author_name ?? '' };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Chưa kiểm tra được video lúc này, hãy thử lại sau.');
    }
  }
}
