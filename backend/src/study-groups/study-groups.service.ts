import { randomBytes } from 'crypto';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { FocusService } from '../focus/focus.service.js';
import { StudyGroup, StudyGroupMember, type GroupKind, type GroupMedia, type MemberStatus } from './study-group.entity.js';
import { callEnabled, closeCall, joinPass, removeFromCall } from './livekit.js';

export const ONCE_TTL_MS = 12 * 3_600_000;
export const MAX_OWNED = 10;
export const MAX_MEMBERS = 30;
const MEET_LINK = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

export const isOpen = (g: StudyGroup, now = Date.now()) =>
  !g.endedAt && (g.kind !== 'once' || now - new Date(g.createdAt).getTime() < ONCE_TTL_MS);

const nameOf = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 60) : '');
const mediaOf = (v: unknown): GroupMedia => (v === 'call' || v === 'meet' ? v : 'quiet');
/** Enough for an owner to recognise someone, not enough to hand out their address. */
const masked = (email: string) => email.replace(/^(.{1,2})[^@]*/, '$1***');

function meetLinkOf(v: unknown): string {
  // people paste the link with "?authuser=0" or without "https://"
  const link = typeof v === 'string' ? v.trim().split('?')[0].replace(/^(?=meet\.)/, 'https://') : '';
  if (link && !MEET_LINK.test(link)) throw new BadRequestException('Link Google Meet có dạng https://meet.google.com/abc-defg-hij.');
  return link;
}

@Injectable()
export class StudyGroupsService {
  constructor(
    @InjectRepository(StudyGroup) private readonly groups: Repository<StudyGroup>,
    @InjectRepository(StudyGroupMember) private readonly members: Repository<StudyGroupMember>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly focus: FocusService,
  ) {}

  private view(g: StudyGroup, userId: number) {
    return { id: g.id, name: g.name, code: g.code, kind: g.kind, media: g.media, isOwner: g.ownerId === userId };
  }

  private async openGroup(where: { id: number } | { code: string }): Promise<StudyGroup> {
    const group = await this.groups.findOne({ where });
    if (!group || !isOpen(group)) throw new NotFoundException('Nhóm này không còn hoạt động.');
    return group;
  }

  private async asMember(groupId: number, userId: number) {
    const group = await this.openGroup({ id: groupId });
    const row = await this.members.findOne({ where: { groupId, userId } });
    if (row?.status !== 'member') throw new ForbiddenException('Bạn chưa được duyệt vào nhóm này.');
    return { group, row };
  }

  private async asOwner(groupId: number, userId: number) {
    const group = await this.openGroup({ id: groupId });
    if (group.ownerId !== userId) throw new ForbiddenException('Chỉ trưởng nhóm làm được việc này.');
    return group;
  }

  private async checkRoom(groupId: number) {
    if ((await this.members.count({ where: { groupId, status: 'member' } })) >= MAX_MEMBERS) {
      throw new BadRequestException(`Nhóm đã đủ ${MAX_MEMBERS} người.`);
    }
  }

  async create(userId: number, body: { name?: unknown; kind?: unknown; media?: unknown; meetLink?: unknown }, now = Date.now()) {
    const name = nameOf(body?.name);
    if (!name) throw new BadRequestException('Hãy đặt tên nhóm.');
    const owned = await this.groups.find({ where: { ownerId: userId, endedAt: IsNull() } });
    if (owned.filter((g) => isOpen(g, now)).length >= MAX_OWNED) {
      throw new BadRequestException(`Bạn đang có ${MAX_OWNED} nhóm. Hãy xóa bớt một nhóm trước.`);
    }
    const media = mediaOf(body?.media);
    const group = await this.groups.save(
      this.groups.create({
        ownerId: userId,
        name,
        code: randomBytes(9).toString('base64url'),
        kind: (body?.kind === 'once' ? 'once' : 'fixed') as GroupKind,
        media,
        meetLink: media === 'meet' ? meetLinkOf(body?.meetLink) : '',
        endedAt: null,
      }),
    );
    await this.members.save(this.members.create({ groupId: group.id, userId, status: 'member', active: false }));
    return this.view(group, userId);
  }

  /** The learner's groups and invitations, and where they are studying now. */
  async list(userId: number) {
    const rows = await this.members.find({ where: { userId } });
    const groups = rows.length ? await this.groups.find({ where: { id: In(rows.map((r) => r.groupId)) } }) : [];
    const byId = new Map(groups.map((g) => [g.id, g]));
    const ownedIds = groups.filter((g) => g.ownerId === userId && isOpen(g)).map((g) => g.id);
    const waiting = ownedIds.length ? await this.members.find({ where: { groupId: In(ownedIds), status: 'pending' } }) : [];

    // only someone already in a group learns how big it is and who is studying there
    const inside = rows.filter((r) => r.status === 'member').map((r) => r.groupId);
    const joined = inside.length ? await this.members.find({ where: { groupId: In(inside), status: 'member' } }) : [];

    const mine = rows.flatMap((r) => {
      const g = byId.get(r.groupId);
      if (!g || !isOpen(g) || r.status === 'removed') return [];
      return [{
        ...this.view(g, userId),
        status: r.status,
        waiting: waiting.filter((w) => w.groupId === g.id).length,
        members: joined.filter((m) => m.groupId === g.id).length,
        studying: r.status === 'member' ? this.focus.getCabin(userId, undefined, Date.now(), g.id).map((p) => p.name) : [],
      }];
    });
    const activeRow = rows.find((r) => r.active);
    const activeGroup = activeRow && byId.get(activeRow.groupId);
    return {
      groups: mine.sort((a, b) => b.id - a.id),
      // open is false when the group closed or the learner was taken out: they stay hidden until they say otherwise
      active: activeRow ? { groupId: activeRow.groupId, name: activeGroup?.name ?? '', open: Boolean(activeGroup && isOpen(activeGroup) && activeRow.status === 'member') } : null,
      callEnabled: callEnabled(),
    };
  }

  /** What someone holding the link sees before they are let in. */
  async preview(userId: number, code: string) {
    const group = await this.openGroup({ code });
    const [row, owner] = await Promise.all([
      this.members.findOne({ where: { groupId: group.id, userId } }),
      this.users.findOne({ where: { id: group.ownerId }, select: { id: true, name: true } }),
    ]);
    const status: MemberStatus | null = row?.status ?? null;
    return { id: group.id, name: group.name, kind: group.kind, media: group.media, ownerName: owner?.name ?? '', status };
  }

  /** Asks to come in. An invited person is in at once; a removed one stays out. */
  async join(userId: number, code: string) {
    const group = await this.openGroup({ code });
    const row = await this.members.findOne({ where: { groupId: group.id, userId } });
    if (row?.status === 'removed') throw new ForbiddenException('Trưởng nhóm chưa cho bạn vào nhóm này.');
    if (row?.status === 'invited') {
      await this.checkRoom(group.id);
      await this.members.update({ id: row.id }, { status: 'member' });
      return { id: group.id, status: 'member' as const };
    }
    if (row) return { id: group.id, status: row.status };
    await this.members.save(this.members.create({ groupId: group.id, userId, status: 'pending', active: false }));
    return { id: group.id, status: 'pending' as const };
  }

  async detail(userId: number, groupId: number) {
    const { group, row } = await this.asMember(groupId, userId);
    const isOwner = group.ownerId === userId;
    const rows = await this.members.find({ where: { groupId, status: In(isOwner ? ['member', 'pending', 'invited'] : ['member']) } });
    const users = await this.users.find({ where: { id: In(rows.map((r) => r.userId)) }, select: { id: true, name: true, email: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    const people = rows.flatMap((r) => {
      const u = byId.get(r.userId);
      if (!u) return [];
      return [{
        userId: r.userId,
        // someone who was only invited has not agreed to show their name yet
        name: r.status === 'invited' ? masked(u.email) : u.name,
        email: isOwner && r.status === 'pending' ? masked(u.email) : undefined,
        status: r.status,
        isOwner: r.userId === group.ownerId,
      }];
    });
    return {
      group: { ...this.view(group, userId), meetLink: group.media === 'meet' ? group.meetLink : '' },
      members: people,
      /** Whether the viewer's own study time is being shown to this group. */
      studyingHere: row.active,
      learners: this.focus.getCabin(userId, undefined, Date.now(), groupId),
      callEnabled: callEnabled(),
    };
  }

  async update(userId: number, groupId: number, body: { name?: unknown; media?: unknown; meetLink?: unknown }) {
    const group = await this.asOwner(groupId, userId);
    const name = body?.name === undefined ? group.name : nameOf(body.name);
    if (!name) throw new BadRequestException('Hãy đặt tên nhóm.');
    const media = body?.media === undefined ? group.media : mediaOf(body.media);
    const meetLink = media !== 'meet' ? '' : body?.meetLink === undefined ? group.meetLink : meetLinkOf(body.meetLink);
    await this.groups.update({ id: groupId }, { name, media, meetLink });
    if (group.media === 'call' && media !== 'call') await closeCall(groupId);
    return { ok: true };
  }

  async end(userId: number, groupId: number) {
    await this.asOwner(groupId, userId);
    await this.groups.update({ id: groupId }, { endedAt: new Date() });
    // everyone inside leaves the room; they come back hidden, not public, until they choose otherwise
    for (const learner of this.focus.getCabin(userId, undefined, Date.now(), groupId)) this.focus.leaveCabin(learner.userId);
    await closeCall(groupId);
    return { ok: true };
  }

  /** Answers the same whether or not the address has an account. */
  async invite(userId: number, groupId: number, email: unknown) {
    await this.asOwner(groupId, userId);
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!address.includes('@')) throw new BadRequestException('Hãy nhập email của bạn học.');
    const user = await this.users
      .createQueryBuilder('u')
      .select('u.id')
      .where('LOWER(u.email) = :address', { address })
      .getOne();
    if (user) {
      const row = await this.members.findOne({ where: { groupId, userId: user.id } });
      // they already asked: inviting them is saying yes
      if (row?.status === 'pending') await this.approve(userId, groupId, user.id);
      else if (row?.status === 'removed') await this.members.update({ id: row.id }, { status: 'invited' });
      else if (!row) await this.members.save(this.members.create({ groupId, userId: user.id, status: 'invited', active: false }));
    }
    return { ok: true };
  }

  async approve(userId: number, groupId: number, targetId: number) {
    await this.asOwner(groupId, userId);
    const row = await this.members.findOne({ where: { groupId, userId: targetId } });
    if (row?.status !== 'pending') throw new NotFoundException('Không còn yêu cầu này.');
    await this.checkRoom(groupId);
    await this.members.update({ id: row.id }, { status: 'member' });
    return { ok: true };
  }

  /** Refuses a request, withdraws an invitation or takes a member out. */
  async remove(userId: number, groupId: number, targetId: number) {
    await this.asOwner(groupId, userId);
    if (targetId === userId) throw new BadRequestException('Trưởng nhóm không thể tự xóa mình; hãy xóa nhóm.');
    const row = await this.members.findOne({ where: { groupId, userId: targetId } });
    if (!row) return { ok: true };
    await this.members.update({ id: row.id }, { status: 'removed' });
    if (row.active) this.focus.leaveCabin(targetId);
    await removeFromCall(groupId, targetId);
    return { ok: true };
  }

  /** A member walking out, or an invited person saying no. */
  async leave(userId: number, groupId: number) {
    const group = await this.groups.findOne({ where: { id: groupId } });
    if (group?.ownerId === userId) throw new BadRequestException('Trưởng nhóm không thể rời nhóm; hãy xóa nhóm.');
    const row = await this.members.findOne({ where: { groupId, userId } });
    // a removed person must not be able to wipe the record and ask again
    if (!row || row.status === 'removed') return { ok: true };
    await this.members.delete({ id: row.id });
    if (row.active) this.focus.leaveCabin(userId);
    await removeFromCall(groupId, userId);
    return { ok: true };
  }

  /** Where the learner studies from now on: inside one group, or in the public room (null). */
  async studyIn(userId: number, groupId: number | null) {
    const row = groupId === null ? null : (await this.asMember(groupId, userId)).row;
    await this.members.update({ userId }, { active: false });
    if (row) await this.members.update({ id: row.id }, { active: true });
    // the last picture and seat belonged to the old place; the next heartbeat puts them in the new one
    this.focus.leaveCabin(userId);
    return { ok: true };
  }

  async callPass(userId: number, name: string, groupId: number) {
    const { group } = await this.asMember(groupId, userId);
    if (group.media !== 'call') throw new BadRequestException('Nhóm này không bật gọi video.');
    const pass = await joinPass(groupId, userId, name);
    if (!pass) throw new BadRequestException('Máy chủ chưa được cấu hình gọi video.');
    return pass;
  }
}
