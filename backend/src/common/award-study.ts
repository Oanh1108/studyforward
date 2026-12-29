import type { EntityManager, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { dayKey } from './day.js';
import { addStudyMinutes } from './study-hours.js';
import { creditStars, streakBonus } from '../companion/companion.logic.js';

export interface StudyCredit {
  minutes: number;
  xp: number;
  /** Words learnt, for the daily activity log. */
  words?: number;
  /** Whether the minutes are worth stars (and the first-study streak bonus). Default yes. */
  stars?: boolean;
}

/**
 * Credits study to an account in one step: XP, minutes today, total hours, streak, stars and the daily activity log.
 *
 * The account row is locked for the whole step, so two reports arriving together (two tabs, a practice and a
 * lesson) are added one after the other instead of one overwriting the other. A new day starts from zero minutes.
 * Returns the account as saved, or null when it does not exist.
 */
export async function creditStudy(
  userRepo: Repository<User>,
  activityRepo: Repository<UserActivityLog>,
  userId: number,
  credit: StudyCredit,
): Promise<User | null> {
  const run = async (users: Repository<User>, logs: Repository<UserActivityLog>, lock: boolean) => {
    const user = await users.findOne({ where: { id: userId }, ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}) });
    if (!user) return null;

    const today = dayKey();
    const yesterday = dayKey(Date.now() - 86400000);
    const firstToday = user.lastActiveDate !== today;
    if (!user.lastActiveDate) user.streakDays = 1;
    else if (user.lastActiveDate === yesterday) user.streakDays = (user.streakDays || 0) + 1;
    else if (user.lastActiveDate !== today) user.streakDays = 1;
    user.lastActiveDate = today;

    // todayMinutes is a running total of one day: the first study of a day does not inherit yesterday's
    user.todayMinutes = (firstToday ? 0 : user.todayMinutes || 0) + credit.minutes;
    user.totalHours = addStudyMinutes(user.totalHours, credit.minutes);
    user.xpPoints = (user.xpPoints || 0) + credit.xp;
    // Stars to spend on the character and pet: one per few minutes of practice, plus a bonus for keeping a streak.
    if (credit.stars !== false) {
      creditStars(user, credit.minutes);
      user.stars = (user.stars || 0) + streakBonus(user.streakDays, firstToday);
    }
    await users.save(user);

    const words = credit.words ?? 0;
    if (credit.minutes || credit.xp || words) {
      let activity = await logs.findOne({ where: { userId, date: today } });
      if (!activity) {
        activity = logs.create({ userId, date: today, minutes: credit.minutes, xpEarned: credit.xp, wordsLearned: words });
      } else {
        activity.minutes += credit.minutes;
        activity.xpEarned += credit.xp;
        activity.wordsLearned += words;
      }
      await logs.save(activity);
    }
    return user;
  };

  const manager = (userRepo as { manager?: EntityManager }).manager;
  if (manager?.transaction) {
    return manager.transaction((m) => run(m.getRepository(User), m.getRepository(UserActivityLog), true));
  }
  // a repository without a database behind it, as in tests, has nothing to lock
  return run(userRepo, activityRepo, false);
}

/** XP, study minutes, streak and the daily activity log, for one minute of practice. */
export async function awardStudy(
  userRepo: Repository<User>,
  activityRepo: Repository<UserActivityLog>,
  userId: number,
  earnedXp: number,
) {
  await creditStudy(userRepo, activityRepo, userId, { minutes: 1, xp: earnedXp });
}
