import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { UserPresence } from './user-presence.entity.js';

/** The app checks in every minute; two missed check-ins and the user counts as gone. */
export const ONLINE_WINDOW_MS = 150_000;
const VIETNAM_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;

/** Midnight in Vietnam of the day `now` falls in. */
export function startOfVietnamDay(now: Date): Date {
  const local = now.getTime() + VIETNAM_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - VIETNAM_OFFSET_MS);
}

/** Head counts only: nobody learns who is online. */
export interface PresenceCounts {
  online: number;
  studying: number;
  today: number;
}

@Injectable()
export class PresenceService {
  constructor(@InjectRepository(UserPresence) private readonly repo: Repository<UserPresence>) {}

  /** Notes that a user is here, without counting anybody. */
  async touch(userId: number, studying: boolean, now = new Date()): Promise<void> {
    await this.repo.upsert({ userId, studying, lastSeenAt: now }, ['userId']);
  }

  async checkIn(userId: number, studying: boolean, now = new Date()): Promise<PresenceCounts> {
    await this.touch(userId, studying, now);
    const since = MoreThanOrEqual(new Date(now.getTime() - ONLINE_WINDOW_MS));
    const [online, learning, today] = await Promise.all([
      this.repo.count({ where: { lastSeenAt: since } }),
      this.repo.count({ where: { lastSeenAt: since, studying: true } }),
      this.repo.count({ where: { lastSeenAt: MoreThanOrEqual(startOfVietnamDay(now)) } }),
    ]);
    return { online, studying: learning, today };
  }
}
