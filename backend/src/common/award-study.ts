import type { Repository } from 'typeorm';
import type { User } from '../users/user.entity.js';
import type { UserActivityLog } from '../users/user-activity-log.entity.js';
import { dayKey } from './day.js';
import { addStudyMinutes } from './study-hours.js';
import { creditStars, streakBonus } from '../companion/companion.logic.js';

/** XP, study minutes, streak and the daily activity log, for one minute of practice. */
export async function awardStudy(
  userRepo: Repository<User>,
  activityRepo: Repository<UserActivityLog>,
  userId: number,
  earnedXp: number,
) {
  const user = await userRepo.findOne({ where: { id: userId } });
  if (!user) return;
  user.xpPoints = (user.xpPoints || 0) + earnedXp;
  user.todayMinutes = (user.todayMinutes || 0) + 1;
  user.totalHours = addStudyMinutes(user.totalHours, 1);

  const todayStr = dayKey();
  const yesterday = dayKey(Date.now() - 86400000);
  const firstToday = user.lastActiveDate !== todayStr;
  if (!user.lastActiveDate) user.streakDays = 1;
  else if (user.lastActiveDate === yesterday) user.streakDays = (user.streakDays || 0) + 1;
  else if (user.lastActiveDate !== todayStr) user.streakDays = 1;
  user.lastActiveDate = todayStr;
  // Stars to spend on the character and pet: one per few minutes of practice, plus a bonus for keeping a streak.
  creditStars(user, 1);
  user.stars = (user.stars || 0) + streakBonus(user.streakDays, firstToday);
  await userRepo.save(user);

  let activity = await activityRepo.findOne({ where: { userId, date: todayStr } });
  if (!activity) {
    activity = activityRepo.create({ userId, date: todayStr, minutes: 1, xpEarned: earnedXp, wordsLearned: 0 });
  } else {
    activity.minutes += 1;
    activity.xpEarned += earnedXp;
  }
  await activityRepo.save(activity);
}
