import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FocusSession } from './focus.entity.js';
import { UsersService } from '../users/users.service.js';

const MAX_FLIGHT_MINUTES = 600;
const CABIN_TTL_MS = 3 * 60_000;
export const FOCUS_MODES = ['flight', 'train', 'cafe', 'library', 'free'] as const;
export type FocusMode = (typeof FOCUS_MODES)[number];
const modeOf = (v: unknown): FocusMode => (FOCUS_MODES as readonly unknown[]).includes(v) ? (v as FocusMode) : 'flight';
const minutes = (v: unknown, max: number) => Math.min(Math.max(Math.round(Number(v) || 0), 0), max);
const place = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
const shortText = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export interface CabinPassenger {
  userId: number;
  name: string;
  avatar: string;
  mode: FocusMode;
  seat: string;
  flightCode: string;
  departure: string;
  destination: string;
  targetMinutes: number;
  startedAt: number;
  topic: string;
  lastPingAt: number;
}

@Injectable()
export class FocusService {
  private readonly cabin = new Map<number, CabinPassenger>();

  constructor(
    @InjectRepository(FocusSession)
    private repo: Repository<FocusSession>,
    private usersService: UsersService,
  ) {}

  private pruneCabin(now = Date.now()) {
    for (const [uid, p] of this.cabin) {
      if (now - p.lastPingAt > CABIN_TTL_MS) this.cabin.delete(uid);
    }
  }

  getCabin(viewerId: number, mode?: string, now = Date.now()) {
    this.pruneCabin(now);
    const filterMode = mode && (FOCUS_MODES as readonly unknown[]).includes(mode) ? (mode as FocusMode) : null;
    return Array.from(this.cabin.values())
      .filter((p) => !filterMode || p.mode === filterMode)
      .map((p) => ({
        ...p,
        isMe: p.userId === viewerId,
      }));
  }

  boardCabin(
    user: { id: number; name?: string; avatar?: string },
    data: Partial<CabinPassenger>,
    now = Date.now(),
  ) {
    this.pruneCabin(now);
    const mode = modeOf(data?.mode);
    const seat = shortText(data?.seat, 16) || '03A';
    const seatCode = seat.split('•')[0].trim().toUpperCase();
    for (const other of this.cabin.values()) {
      if (other.userId !== user.id && other.mode === mode && other.seat.split('•')[0].trim().toUpperCase() === seatCode) {
        return {
          ok: false as const,
          takenBy: other.name,
          passengers: this.getCabin(user.id, mode, now),
        };
      }
    }
    const passenger: CabinPassenger = {
      userId: user.id,
      name: shortText(user.name, 60) || 'Học viên',
      avatar: shortText(user.avatar, 300),
      mode,
      seat: seatCode,
      flightCode: shortText(data?.flightCode, 16) || 'SF-204',
      departure: place(data?.departure) || 'TP. Hồ Chí Minh',
      destination: place(data?.destination) || 'New York',
      targetMinutes: minutes(data?.targetMinutes, MAX_FLIGHT_MINUTES) || 25,
      startedAt: Number.isFinite(Number(data?.startedAt)) ? Number(data?.startedAt) : now,
      topic: shortText(data?.topic, 80),
      lastPingAt: now,
    };
    this.cabin.set(user.id, passenger);
    return {
      ok: true as const,
      passenger,
      passengers: this.getCabin(user.id, mode, now),
    };
  }

  leaveCabin(userId: number) {
    this.cabin.delete(userId);
    return { ok: true };
  }

  async createSession(userId: number, data: Partial<FocusSession>) {
    // Named fields only: an "id" in the body used to overwrite that row, whoever it belonged to.
    const targetMinutes = minutes(data?.targetMinutes, MAX_FLIGHT_MINUTES);
    const actualMinutes = minutes(data?.actualMinutes, targetMinutes);
    const saved = await this.repo.save(
      this.repo.create({
        userId,
        mode: modeOf(data?.mode),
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
