import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { User, UserRole } from './user.entity.js';
import { UserActivityLog } from './user-activity-log.entity.js';
import { dayKey, weekOf } from '../common/day.js';

export type Period = 'week' | 'month' | 'all';

/** More than this in one day is not studying, so it does not push anybody up the board. */
export const DAILY_XP_CAP = 500;
const TOP = 20;

/** What others may see about a learner: no id, no email. */
export interface Standing {
  rank: number;
  name: string;
  avatar: string;
  xp: number;
  minutes: number;
  streak: number;
  isMe: boolean;
}

export interface Leaderboard {
  period: Period;
  /** The last day that counts, for the countdown; null for all time. */
  endsOn: string | null;
  players: number;
  top: Standing[];
  me: {
    rank: number | null;
    xp: number;
    /** XP still needed to pass the learner just above, and their name. */
    next: { name: string; xp: number } | null;
    hidden: boolean;
    /** Admins run the site and are not ranked. */
    ranked: boolean;
  };
}

/** The first and last day that count. */
export function periodRange(period: 'week' | 'month', today: string): [string, string] {
  if (period === 'week') {
    const week = weekOf(today);
    return [week[0], week[6]];
  }
  const [year, month] = today.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [`${today.slice(0, 8)}01`, `${today.slice(0, 8)}${String(last).padStart(2, '0')}`];
}

/** A name that is an email address would publish the address. */
const publicName = (name: string) => (name || '').split('@')[0].trim().slice(0, 40) || 'Người học';

/**
 * A profile accepts any address as an avatar. Showing it to others would make their browsers visit it, so only
 * pictures this site stored, or Google's own profile pictures, are passed on.
 */
export function publicAvatar(avatar: string, backendUrl = process.env.BACKEND_URL ?? ''): string {
  const own = backendUrl.replace(/\/+$/, '');
  if (avatar.startsWith('/uploads/') || (own && avatar.startsWith(`${own}/uploads/`))) return avatar;
  return /^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|public\.blob\.vercel-storage\.com)\//i.test(avatar) ? avatar : '';
}

@Injectable()
export class LeaderboardService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserActivityLog) private readonly activity: Repository<UserActivityLog>,
  ) {}

  async board(userId: number, period: Period, now = Date.now()): Promise<Leaderboard> {
    const today = dayKey(now);
    const yesterday = dayKey(now - 86400000);
    const range = period === 'all' ? null : periodRange(period, today);

    const [people, logs] = await Promise.all([
      this.users.find({
        select: { id: true, name: true, avatar: true, role: true, xpPoints: true, totalHours: true, streakDays: true, lastActiveDate: true, isLocked: true, hideFromLeaderboard: true },
      }),
      range ? this.activity.find({ where: { date: Between(range[0], range[1]) } }) : Promise.resolve([]),
    ]);

    const earned = new Map<number, { xp: number; minutes: number }>();
    for (const log of logs) {
      const sum = earned.get(log.userId) ?? { xp: 0, minutes: 0 };
      sum.xp += Math.min(DAILY_XP_CAP, Math.max(0, log.xpEarned));
      sum.minutes += Math.max(0, log.minutes);
      earned.set(log.userId, sum);
    }

    const scored = people
      .filter((u) => u.role !== UserRole.ADMIN && !u.isLocked && !u.hideFromLeaderboard)
      .map((u) => ({
        user: u,
        xp: range ? (earned.get(u.id)?.xp ?? 0) : u.xpPoints || 0,
        minutes: range ? (earned.get(u.id)?.minutes ?? 0) : Math.round((u.totalHours || 0) * 60),
      }))
      .filter((s) => s.xp > 0)
      .sort((a, b) => b.xp - a.xp || b.minutes - a.minutes || a.user.id - b.user.id);

    const standings: Standing[] = scored.map((s, i) => ({
      rank: i + 1,
      name: publicName(s.user.name),
      avatar: publicAvatar(s.user.avatar || ''),
      xp: s.xp,
      minutes: s.minutes,
      // a streak that was not kept up yesterday or today is over
      streak: s.user.lastActiveDate === today || s.user.lastActiveDate === yesterday ? s.user.streakDays || 0 : 0,
      isMe: s.user.id === userId,
    }));

    const me = people.find((u) => u.id === userId);
    const at = standings.findIndex((s) => s.isMe);
    const myXp = at >= 0 ? standings[at].xp : range ? (earned.get(userId)?.xp ?? 0) : (me?.xpPoints ?? 0);
    // the one to beat: whoever is just above, or the last one on the board when not on it yet
    const above = at > 0 ? standings[at - 1] : at < 0 ? standings[standings.length - 1] : undefined;
    const ranked = me?.role !== UserRole.ADMIN;

    return {
      period,
      endsOn: range?.[1] ?? null,
      players: standings.length,
      top: standings.slice(0, TOP),
      me: {
        rank: at >= 0 ? at + 1 : null,
        xp: myXp,
        next: ranked && above && !me?.hideFromLeaderboard ? { name: above.name, xp: Math.max(1, above.xp - myXp + 1) } : null,
        hidden: !!me?.hideFromLeaderboard,
        ranked,
      },
    };
  }

  async setHidden(userId: number, hidden: boolean) {
    await this.users.update({ id: userId }, { hideFromLeaderboard: hidden });
    return { hidden };
  }
}
