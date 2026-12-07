import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FocusSession } from './focus.entity.js';
import { UsersService } from '../users/users.service.js';

const MAX_FLIGHT_MINUTES = 600;
const minutes = (v: unknown, max: number) => Math.min(Math.max(Math.round(Number(v) || 0), 0), max);
const place = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');

@Injectable()
export class FocusService {
  constructor(
    @InjectRepository(FocusSession)
    private repo: Repository<FocusSession>,
    private usersService: UsersService,
  ) {}

  async createSession(userId: number, data: Partial<FocusSession>) {
    // Named fields only: an "id" in the body used to overwrite that row, whoever it belonged to.
    const targetMinutes = minutes(data?.targetMinutes, MAX_FLIGHT_MINUTES);
    const actualMinutes = minutes(data?.actualMinutes, targetMinutes);
    const saved = await this.repo.save(
      this.repo.create({
        userId,
        departure: place(data?.departure),
        destination: place(data?.destination),
        targetMinutes,
        actualMinutes,
        status: data?.status === 'completed' ? 'completed' : 'aborted',
      }),
    );
    // counts towards today's goal and the progress chart
    if (actualMinutes > 0) await this.usersService.logActivity(userId, actualMinutes);
    return saved;
  }

  async getHistory(userId: number) {
    return this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' }
    });
  }
}
