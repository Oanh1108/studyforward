import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { FocusSession } from './focus.entity.js';
import { UsersService } from '../users/users.service.js';
import { StudyGroup, StudyGroupMember } from '../study-groups/study-group.entity.js';

const MAX_FLIGHT_MINUTES = 600;
const CABIN_TTL_MS = 3 * 60_000;
/** A picture older than this is no longer "live" and is not shown. */
const FRAME_TTL_MS = 30_000;
/** About 220 KB of JPEG: a sharp 640×480 still, with room for a busy background. */
const MAX_FRAME_CHARS = 300_000;
const FRAME = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
export const FOCUS_MODES = ['flight', 'train', 'cafe', 'library', 'free'] as const;
export type FocusMode = (typeof FOCUS_MODES)[number];
/** The seats of each place, as the app draws them. */
const SEATS: Record<FocusMode, string[]> = {
  flight: ['12A', '12C', '12D', '12F', '14A', '14C', '14D', '14F', '15A', '15C', '15D', '15F', '16A', '16C', '16D', '16F', '17A', '17F'],
  train: ['T1A', 'T1B', 'T1C', 'T1D', 'T2A', 'T2B', 'T2C', 'T2D', 'T3A', 'T3B', 'T3C', 'T3D', 'T4A', 'T4B', 'T4C', 'T4D', 'T5A', 'T5B'],
  cafe: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09', 'B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17', 'B18'],
  library: ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D11', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17', 'D18'],
  free: ['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08', 'F09', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17', 'F18'],
};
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
  paused: boolean;
  /** Time studied when last heard from, pauses left out; what a paused learner is shown with. */
  elapsedMs: number;
  lastPingAt: number;
  /** Where they are seen: null is the public room, a group's id is that group only, a negative number is nobody. */
  groupId: number | null;
}

@Injectable()
export class FocusService {
  private readonly cabin = new Map<number, CabinPassenger>();

  // camera stills, in memory only: the newest one per learner, never written anywhere
  private readonly frames = new Map<number, { frame: string; at: number }>();
  private readonly reports = new Map<number, Set<number>>();
  private readonly blocked = new Set<number>();

  constructor(
    @InjectRepository(FocusSession)
    private repo: Repository<FocusSession>,
    private usersService: UsersService,
    @InjectRepository(StudyGroupMember)
    private members?: Repository<StudyGroupMember>,
    @InjectRepository(StudyGroup)
    private groups?: Repository<StudyGroup>,
  ) {}

  /**
   * Where this learner chose to be seen. Kept in the database, so a restart cannot turn a private learner public. One
   * whose group closed, or who was taken out of it, is shown to nobody until they choose again.
   */
  async scopeOf(userId: number): Promise<number | null> {
    const row = await this.members?.findOne({ where: { userId, active: true } });
    if (!row) return null;
    const group = row.status === 'member' ? await this.groups?.findOne({ where: { id: row.groupId } }) : null;
    return group && !group.endedAt ? group.id : -userId;
  }

  private pruneCabin(now = Date.now()) {
    for (const [uid, p] of this.cabin) {
      if (now - p.lastPingAt > CABIN_TTL_MS) {
        this.cabin.delete(uid);
        this.frames.delete(uid);
      }
    }
  }

  getCabin(viewerId: number, mode?: string, now = Date.now(), groupId: number | null = null) {
    this.pruneCabin(now);
    const filterMode = mode && (FOCUS_MODES as readonly unknown[]).includes(mode) ? (mode as FocusMode) : null;
    return Array.from(this.cabin.values())
      .filter((p) => p.groupId === groupId && (!filterMode || p.mode === filterMode))
      .map((p) => ({
        ...p,
        isMe: p.userId === viewerId,
      }));
  }

  boardCabin(
    user: { id: number; name?: string; avatar?: string },
    data: Partial<CabinPassenger>,
    now = Date.now(),
    groupId: number | null = null,
  ) {
    this.pruneCabin(now);
    const mode = modeOf(data?.mode);
    // The seat asked for, else the one already held, else any free one. A full place still lets the learner in,
    // without a seat: being in the room never depends on getting one.
    const taken = new Set([...this.cabin.values()].filter((p) => p.userId !== user.id && p.mode === mode && p.groupId === groupId).map((p) => p.seat));
    const held = this.cabin.get(user.id);
    const wanted = [shortText(data?.seat, 16).toUpperCase(), held?.mode === mode ? held.seat : ''];
    const seatCode = [...wanted, ...SEATS[mode]].find((s) => SEATS[mode].includes(s) && !taken.has(s)) ?? '';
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
      paused: data?.paused === true,
      elapsedMs: minutes(data?.elapsedMs, MAX_FLIGHT_MINUTES * 60_000),
      lastPingAt: now,
      groupId,
    };
    this.cabin.set(user.id, passenger);
    if (passenger.paused) this.frames.delete(user.id);
    return {
      ok: true as const,
      passenger,
      passengers: this.getCabin(user.id, mode, now, groupId),
    };
  }

  leaveCabin(userId: number) {
    this.cabin.delete(userId);
    this.frames.delete(userId);
    return { ok: true };
  }

  /** Takes one still from a learner who is in the room and studying. */
  putFrame(userId: number, frame: unknown, now = Date.now()) {
    if (this.blocked.has(userId)) throw new ForbiddenException('Camera của bạn đã bị quản trị viên tắt.');
    this.pruneCabin(now);
    const learner = this.cabin.get(userId);
    if (!learner || learner.paused) throw new ConflictException('Bạn chưa ở trong phòng học.');
    if (typeof frame !== 'string' || frame.length > MAX_FRAME_CHARS || !FRAME.test(frame)) {
      throw new BadRequestException('Ảnh không hợp lệ.');
    }
    this.frames.set(userId, { frame, at: now });
    return { ok: true };
  }

  removeFrame(userId: number) {
    this.frames.delete(userId);
    return { ok: true };
  }

  /**
   * The live pictures of one place (see groupId above); how often each was reported is told to admins only. A group's
   * pictures stay inside it, except that an admin also sees one that was reported.
   */
  getFrames(isAdmin: boolean, now = Date.now(), groupId: number | null = null) {
    this.pruneCabin(now);
    return [...this.frames]
      .filter(([, f]) => now - f.at <= FRAME_TTL_MS)
      .filter(([userId]) => this.cabin.get(userId)?.groupId === groupId || (isAdmin && this.reports.has(userId)))
      .map(([userId, f]) => ({ userId, frame: f.frame, ageMs: now - f.at, ...(isAdmin ? { reports: this.reports.get(userId)?.size ?? 0 } : {}) }));
  }

  reportCamera(reporterId: number, targetId: number) {
    if (reporterId !== targetId && this.frames.has(targetId)) {
      this.reports.set(targetId, (this.reports.get(targetId) ?? new Set()).add(reporterId));
    }
    return { ok: true };
  }

  /** An admin's switch: no more pictures from this learner until the server restarts. */
  blockCamera(targetId: number) {
    this.blocked.add(targetId);
    this.frames.delete(targetId);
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

  /** What everyone has studied since the viewer's midnight: two totals, never who. */
  async getToday(since: unknown, now = Date.now()) {
    const twoDays = 48 * 3_600_000;
    const asked = Number(since);
    const from = Number.isFinite(asked) && asked > 0 ? Math.min(Math.max(asked, now - twoDays), now) : now - twoDays / 2;
    // a day's slack in the query, then the exact cut on the values as the app reads them
    const rows = await this.repo.find({ where: { createdAt: MoreThanOrEqual(new Date(from - twoDays / 2)) } });
    const counted = rows.filter((r) => r.actualMinutes > 0 && new Date(r.createdAt).getTime() >= from);
    return {
      learners: new Set(counted.map((r) => r.userId)).size,
      minutes: counted.reduce((sum, r) => sum + r.actualMinutes, 0),
    };
  }

  async getHistory(userId: number) {
    return this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' }
    });
  }
}
