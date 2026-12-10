import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { UserPresence } from './user-presence.entity.js';
import { User } from './user.entity.js';
import { UserActivityLog } from './user-activity-log.entity.js';
import { dayKey } from '../common/day.js';

/** The app checks in every minute; two missed check-ins and the user counts as gone. */
export const ONLINE_WINDOW_MS = 150_000;
/** How far back the admin's roster looks, and how many people it lists at most. */
export const ROSTER_DAYS = 7;
export const ROSTER_LIMIT = 200;
const DAY_MS = 86_400_000;

/** One person on the admin's roster. Times are ISO strings; the page works out the minutes. */
export interface RosterEntry {
  userId: number;
  name: string;
  email: string;
  role: string;
  status: 'studying' | 'online' | 'offline';
  /** When the current (or, once offline, the last) visit began. */
  sessionStartedAt: string;
  lastSeenAt: string;
  /** Minutes studied today, from the learner's own activity log. */
  studyMinutesToday: number;
}

export interface Roster {
  serverNow: string;
  entries: RosterEntry[];
}

@Injectable()
export class PresenceService {
  constructor(
    @InjectRepository(UserPresence) private readonly repo: Repository<UserPresence>,
    @InjectRepository(User) private readonly userRepo?: Repository<User>,
    @InjectRepository(UserActivityLog) private readonly activityRepo?: Repository<UserActivityLog>,
  ) {}

  /** Notes that a user is here, without counting anybody. */
  async touch(userId: number, studying: boolean, now = new Date()): Promise<void> {
    const previous = await this.repo.findOne({ where: { userId } });
    const stillHere = previous && now.getTime() - previous.lastSeenAt.getTime() <= ONLINE_WINDOW_MS;
    // Same visit while check-ins keep coming; a gap means they left and came back.
    const sessionStartedAt = stillHere ? (previous.sessionStartedAt ?? previous.lastSeenAt) : now;
    await this.repo.upsert({ userId, studying, lastSeenAt: now, sessionStartedAt }, ['userId']);
  }

  /** Who is around and who left, for the admin: online people first, then the most recently seen. */
  async roster(now = new Date()): Promise<Roster> {
    const rows = await this.repo.find({
      where: { lastSeenAt: MoreThanOrEqual(new Date(now.getTime() - ROSTER_DAYS * DAY_MS)) },
      order: { lastSeenAt: 'DESC' },
      take: ROSTER_LIMIT,
    });
    const ids = rows.map((r) => r.userId);
    const [users, logs] = ids.length
      ? await Promise.all([
          this.userRepo!.find({ where: { id: In(ids) }, select: { id: true, name: true, email: true, role: true } }),
          this.activityRepo!.find({ where: { userId: In(ids), date: dayKey(now.getTime()) } }),
        ])
      : [[], []];
    const userById = new Map(users.map((u) => [u.id, u]));
    const minutesById = new Map(logs.map((l) => [l.userId, l.minutes]));
    const cutoff = now.getTime() - ONLINE_WINDOW_MS;

    const entries = rows.flatMap((r): RosterEntry[] => {
      const user = userById.get(r.userId);
      if (!user) return []; // the account is gone
      const here = r.lastSeenAt.getTime() >= cutoff;
      return [
        {
          userId: r.userId,
          name: user.name,
          email: user.email,
          role: user.role,
          status: here ? (r.studying ? 'studying' : 'online') : 'offline',
          sessionStartedAt: (r.sessionStartedAt ?? r.lastSeenAt).toISOString(),
          lastSeenAt: r.lastSeenAt.toISOString(),
          studyMinutesToday: minutesById.get(r.userId) ?? 0,
        },
      ];
    });
    // online first (stable, so recency order holds inside each group)
    entries.sort((a, b) => Number(b.status !== 'offline') - Number(a.status !== 'offline'));
    return { serverNow: now.toISOString(), entries };
  }
}
