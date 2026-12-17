import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { CommunityMessage, CommunityReaction, DirectMessage, Friendship, MessageFile } from './messaging.entity.js';
import type { MessageFileDto, RoomMessageDto, SendMessageDto } from './messaging.dto.js';
import { decodedSize, looksLike, MAX_FILE_BYTES, MAX_PENDING_REQUESTS, MAX_STORED_BYTES, mayMessage, PAGE, pairKey, preview, STRANGER_LIMIT, strangerMayWrite, validSticker } from './messaging.rules.js';

/** The same answer whether or not the address has an account, so that addresses cannot be tried one by one. */
const REQUEST_SENT = { message: 'Nếu email này có tài khoản, lời mời kết bạn đã được gửi.' };

const person = (u: User) => ({ id: u.id, name: u.name, avatar: u.avatar || '', isAdmin: u.role === UserRole.ADMIN });

const shown = (m: DirectMessage, me: number, quoted?: Map<number, DirectMessage>) => ({
  replyTo: ((q) => (q ? { id: q.id, mine: q.senderId === me, text: preview(q.body, q.fileName, q.fileType) } : null))(m.replyToId ? quoted?.get(m.replyToId) : undefined),
  id: m.id,
  mine: m.senderId === me,
  text: m.body,
  file: m.fileId ? { id: m.fileId, name: m.fileName ?? 'tệp', mimeType: m.fileType ?? 'text/plain' } : null,
  announcement: m.announcement,
  reported: Boolean(m.reportedAt),
  createdAt: m.createdAt,
  read: Boolean(m.readAt),
});

@Injectable()
export class MessagingService {
  /** Who is typing where, and when they last said so. Kept in memory: it is only good for a few seconds. */
  private readonly typers = new Map<string, Map<number, number>>();

  private ping(scope: string, me: number) {
    const here = this.typers.get(scope) ?? new Map<number, number>();
    here.set(me, Date.now());
    this.typers.set(scope, here);
  }

  private typingNow(scope: string, me: number): number[] {
    const here = this.typers.get(scope);
    if (!here) return [];
    const now = Date.now();
    const ids: number[] = [];
    for (const [id, at] of here) {
      if (now - at > 5000) here.delete(id);
      else if (id !== me) ids.push(id);
    }
    if (!here.size) this.typers.delete(scope);
    return ids;
  }

  constructor(
    @InjectRepository(Friendship) private readonly friendships: Repository<Friendship>,
    @InjectRepository(DirectMessage) private readonly messages: Repository<DirectMessage>,
    @InjectRepository(MessageFile) private readonly files: Repository<MessageFile>,
    @InjectRepository(CommunityMessage) private readonly room: Repository<CommunityMessage>,
    @InjectRepository(CommunityReaction) private readonly reactions: Repository<CommunityReaction>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  private async account(id: number): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Không tìm thấy người này.');
    return user;
  }

  /** The other account, and whether the two write freely (friends, or an admin) or as strangers from the community. */
  private async partner(me: number, other: number): Promise<{ user: User; free: boolean }> {
    if (me === other) throw new BadRequestException('Không thể tự nhắn cho chính mình.');
    const [mine, theirs, friendship] = await Promise.all([
      this.account(me),
      this.users.findOne({ where: { id: other } }),
      this.friendships.findOne({ where: { pairKey: pairKey(me, other), status: 'accepted' } }),
    ]);
    const free = Boolean(theirs) && mayMessage(mine.role === UserRole.ADMIN, theirs!.role === UserRole.ADMIN, Boolean(friendship));
    // the same refusal for no account at all and for a locked one
    if (!theirs || (!free && theirs.isLocked)) throw new ForbiddenException('Không nhắn được cho người này.');
    return { user: theirs, free };
  }

  /** What is left of a stranger's few messages in a row: those sent since the other last wrote. */
  private async remaining(me: number, other: number): Promise<number> {
    const key = pairKey(me, other);
    const theirs = await this.messages.findOne({ where: { pairKey: key, senderId: other }, order: { id: 'DESC' }, select: { id: true } });
    const unanswered = await this.messages.count({ where: { pairKey: key, senderId: me, ...(theirs ? { id: MoreThan(theirs.id) } : {}) } });
    return strangerMayWrite(unanswered) ? STRANGER_LIMIT - unanswered : 0;
  }

  /** Friends, admins and (for an admin) everyone who has written, with the last message and the unread count. */
  async overview(me: number) {
    const self = await this.account(me);
    const isAdmin = self.role === UserRole.ADMIN;
    const [ties, last, unread] = await Promise.all([
      this.friendships.find({ where: [{ requesterId: me }, { addresseeId: me }] }),
      this.messages
        .createQueryBuilder('m')
        .distinctOn(['m.pairKey'])
        // an announcement goes to everyone, so for the admin it does not by itself make a conversation
        .where(`(m.senderId = :me OR m.recipientId = :me)${isAdmin ? ' AND m.announcement = false' : ''}`, { me })
        .orderBy('m.pairKey')
        .addOrderBy('m.id', 'DESC')
        .getMany(),
      this.messages
        .createQueryBuilder('m')
        .select('m.senderId', 'senderId')
        .addSelect('COUNT(*)', 'count')
        .where('m.recipientId = :me AND m.readAt IS NULL', { me })
        .groupBy('m.senderId')
        .getRawMany<{ senderId: number; count: string }>(),
    ]);
    const other = (m: DirectMessage) => (m.senderId === me ? m.recipientId : m.senderId);
    const lastWith = new Map(last.map((m) => [other(m), m]));
    const unreadFrom = new Map(unread.map((r) => [Number(r.senderId), Number(r.count)]));
    const friendIds = new Set(ties.filter((f) => f.status === 'accepted').map((f) => (f.requesterId === me ? f.addresseeId : f.requesterId)));
    const pending = ties.filter((f) => f.status === 'pending');

    const admins = isAdmin ? [] : await this.users.find({ where: { role: UserRole.ADMIN } });
    const ids = new Set<number>([...friendIds, ...admins.map((a) => a.id), ...lastWith.keys()]);
    ids.delete(me);
    const askers = pending.filter((f) => f.addresseeId === me);
    const people = new Map(
      (await this.users.find({ where: { id: In([...ids, ...askers.map((f) => f.requesterId), 0]) } })).map((u) => [u.id, u]),
    );

    const contacts = [...ids]
      .flatMap((id) => {
        const user = people.get(id);
        if (!user) return [];
        const m = lastWith.get(id);
        return [{
          ...person(user),
          friend: friendIds.has(id),
          last: m ? { text: preview(m.body, m.fileName, m.fileType), at: m.createdAt, mine: m.senderId === me } : null,
          unread: unreadFrom.get(id) ?? 0,
        }];
      })
      // support first, then the newest conversations, then friends not yet written to
      .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || (b.last?.at.getTime() ?? 0) - (a.last?.at.getTime() ?? 0) || a.name.localeCompare(b.name, 'vi'));

    return {
      isAdmin,
      contacts,
      requests: askers.flatMap((f) => {
        const user = people.get(f.requesterId);
        return user ? [{ id: f.id, userId: f.requesterId, name: user.name, avatar: user.avatar || '', email: user.email }] : [];
      }),
      sentRequests: ties.filter((f) => f.status === 'pending' && f.requesterId === me).map((f) => f.addresseeId),
    };
  }

  /** Learners by name, to start a chat with anyone; never their address. */
  async people(me: number, query: string) {
    const q = query.trim();
    if (q.length < 2) return [];
    const found = await this.users.find({
      where: { name: ILike(`%${q.replace(/[\\%_]/g, '\\$&')}%`), id: Not(me), isLocked: false },
      order: { name: 'ASC' },
      take: 20,
    });
    return found.map(person);
  }

  private async roomLines(rows: CommunityMessage[], me: number) {
    const replyIds = [...new Set(rows.flatMap((r) => (r.replyToId ? [r.replyToId] : [])))];
    const quoted = new Map((replyIds.length ? await this.room.find({ where: { id: In(replyIds) } }) : []).map((q) => [q.id, q]));
    const ids = [...new Set([...rows.map((r) => r.userId), ...[...quoted.values()].map((q) => q.userId)]), 0];
    const people = new Map((await this.users.find({ where: { id: In(ids) } })).map((u) => [u.id, u]));
    return rows.map((r) => {
      const u = people.get(r.userId);
      const q = r.replyToId ? quoted.get(r.replyToId) : undefined;
      return {
        id: r.id, userId: r.userId, name: u?.name ?? 'Đã xóa', avatar: u?.avatar || '', isAdmin: u?.role === UserRole.ADMIN, mine: r.userId === me, text: r.body,
        currentLevel: u?.currentLevel || '',
        goal: u?.goal ?? 0,
        streakDays: u?.streakDays ?? 0,
        xpPoints: u?.xpPoints ?? 0,
        file: r.fileId ? { id: r.fileId, name: r.fileName || 'Tệp đính kèm', mimeType: r.fileType || 'application/octet-stream' } : null,
        createdAt: r.createdAt,
        replyTo: q ? { id: q.id, name: people.get(q.userId)?.name ?? 'Đã xóa', text: q.body || (q.fileId ? 'Tệp đính kèm' : '') } : null,
      };
    });
  }

  /** The newest page of the community room, the page before an id, or only what arrived after one. */
  async roomMessages(me: number, cursor: { before?: number; after?: number; from?: number }) {
    // the pinned note is shown apart, on top, and is not one of the lines
    const rows = cursor.after
      ? await this.room.find({ where: { id: MoreThan(cursor.after), pinned: false }, order: { id: 'ASC' }, take: PAGE })
      : (await this.room.find({ where: { pinned: false, ...(cursor.before ? { id: LessThan(cursor.before) } : {}) }, order: { id: 'DESC' }, take: PAGE })).reverse();
    const note = await this.room.findOne({ where: { pinned: true }, order: { id: 'DESC' } });
    // the answers to every line from `from` (or from the oldest line sent) on, so a poll also learns of new and removed ones
    const low = cursor.from ?? rows[0]?.id ?? 0;
    const answers = low ? await this.reactions.find({ where: { messageId: MoreThan(low - 1) }, take: 3000 }) : [];
    const reactions: Record<number, { emoji: string; count: number; mine: boolean }[]> = {};
    for (const r of answers) {
      const list = (reactions[r.messageId] ??= []);
      const entry = list.find((e) => e.emoji === r.emoji) ?? list[list.push({ emoji: r.emoji, count: 0, mine: false }) - 1];
      entry.count += 1;
      if (r.userId === me) entry.mine = true;
    }
    const typingIds = this.typingNow('room', me).slice(0, 3);
    const typing = typingIds.length ? (await this.users.find({ where: { id: In(typingIds) } })).map((u) => u.name) : [];
    return {
      typing,
      pinned: note ? (await this.roomLines([note], me))[0] : null,
      messages: await this.roomLines(rows, me),
      reactions,
      reactionsFrom: low,
      hasMore: !cursor.after && rows.length === PAGE,
    };
  }

  pingRoom(me: number) {
    this.ping('room', me);
    return { success: true };
  }

  async pingThread(me: number, other: number) {
    await this.partner(me, other);
    this.ping(pairKey(me, other), me);
    return { success: true };
  }

  async say(me: number, dto: RoomMessageDto) {
    const body = (dto.text ?? '').trim().replace(/\n{3,}/g, '\n\n');
    const file = dto.file;
    if (!body && !file) throw new BadRequestException('Tin nhắn đang trống.');
    if (!validSticker(body)) throw new BadRequestException('Nhãn dán này chưa dùng được.');
    if (dto.replyToId && !(await this.room.exists({ where: { id: dto.replyToId, pinned: false } }))) throw new NotFoundException('Tin được trả lời không còn nữa.');
    const stored = file ? await this.storeFile(me, 0, file) : null;
    const saved = await this.room.save(this.room.create({
      userId: me,
      body,
      replyToId: dto.replyToId ?? null,
      fileId: stored?.id ?? null,
      fileName: stored?.name ?? null,
      fileType: stored?.mimeType ?? null,
    }));
    this.typers.get('room')?.delete(me);
    return (await this.roomLines([saved], me))[0];
  }

  /** Replaces the pinned note. */
  async pin(adminId: number, text: string) {
    const body = text.trim();
    if (!body) throw new BadRequestException('Tin ghim đang trống.');
    await this.room.delete({ pinned: true });
    const saved = await this.room.save(this.room.create({ userId: adminId, body, pinned: true }));
    return (await this.roomLines([saved], adminId))[0];
  }

  async unpin() {
    await this.room.delete({ pinned: true });
    return { success: true };
  }

  /** Puts an emoji on a line; the same one again takes it off, another one replaces it. */
  async react(me: number, messageId: number, emoji: string) {
    if (!(await this.room.exists({ where: { id: messageId, pinned: false } }))) throw new NotFoundException('Không tìm thấy tin nhắn.');
    const mine = await this.reactions.findOne({ where: { messageId, userId: me } });
    if (mine?.emoji === emoji) await this.reactions.delete(mine.id);
    else if (mine) await this.reactions.update(mine.id, { emoji });
    else await this.reactions.save(this.reactions.create({ messageId, userId: me, emoji }));
    return { success: true };
  }

  async removeRoomMessage(id: number) {
    await this.reactions.delete({ messageId: id });
    await this.room.delete(id);
    return { success: true };
  }

  /** For the badge in the menu. */
  async counts(me: number) {
    const [unread, requests] = await Promise.all([
      this.messages.count({ where: { recipientId: me, readAt: IsNull() } }),
      this.friendships.count({ where: { addresseeId: me, status: 'pending' } }),
    ]);
    return { unread, requests };
  }

  async requestFriend(me: number, email: string) {
    const self = await this.account(me);
    // exact address, any letter case; ILike with the wildcards escaped
    const target = await this.users.findOne({ where: { email: ILike(email.trim().replace(/[\\%_]/g, '\\$&')) } });
    return this.ask(self, target);
  }

  /** The same, for someone met in the community, where there is no address to type. */
  async requestFriendById(me: number, userId: number) {
    const [self, target] = await Promise.all([this.account(me), this.users.findOne({ where: { id: userId } })]);
    return this.ask(self, target);
  }

  private async ask(self: User, target: User | null) {
    const me = self.id;
    if (!target || target.id === me || target.role === UserRole.ADMIN || self.role === UserRole.ADMIN) return REQUEST_SENT;
    const key = pairKey(me, target.id);
    const existing = await this.friendships.findOne({ where: { pairKey: key } });
    if (existing) {
      // they had asked first: asking back is a yes
      if (existing.status === 'pending' && existing.addresseeId === me) await this.friendships.update(existing.id, { status: 'accepted' });
      return REQUEST_SENT;
    }
    if ((await this.friendships.count({ where: { requesterId: me, status: 'pending' } })) >= MAX_PENDING_REQUESTS) {
      throw new BadRequestException('Bạn còn quá nhiều lời mời chưa được trả lời.');
    }
    await this.friendships.save(this.friendships.create({ requesterId: me, addresseeId: target.id, pairKey: key, status: 'pending' }));
    return REQUEST_SENT;
  }

  async accept(me: number, requestId: number) {
    const done = await this.friendships.update({ id: requestId, addresseeId: me, status: 'pending' }, { status: 'accepted' });
    if (!done.affected) throw new NotFoundException('Lời mời này không còn nữa.');
    return { success: true };
  }

  async decline(me: number, requestId: number) {
    await this.friendships.delete({ id: requestId, addresseeId: me, status: 'pending' });
    return { success: true };
  }

  async unfriend(me: number, other: number) {
    await this.friendships.delete({ pairKey: pairKey(me, other) });
    return { success: true };
  }

  /** The newest page of a chat, the page before an id, or only what arrived after one. Opening it marks it read. */
  async thread(me: number, other: number, cursor: { before?: number; after?: number }) {
    const { user: them, free } = await this.partner(me, other);
    const key = pairKey(me, other);
    const rows = cursor.after
      ? await this.messages.find({ where: { pairKey: key, id: MoreThan(cursor.after) }, order: { id: 'ASC' }, take: PAGE })
      : (await this.messages.find({ where: { pairKey: key, ...(cursor.before ? { id: LessThan(cursor.before) } : {}) }, order: { id: 'DESC' }, take: PAGE })).reverse();
    await this.messages.update({ pairKey: key, recipientId: me, readAt: IsNull() }, { readAt: new Date() });
    // the last of my messages the other has read, so a poll can update the ticks of older ones
    const seen = await this.messages.findOne({ where: { pairKey: key, senderId: me, readAt: Not(IsNull()) }, order: { id: 'DESC' } });
    const quoted = await this.quotes(rows, key);
    return {
      with: person(them),
      typing: this.typingNow(key, me).includes(other),
      stranger: !free,
      remaining: free ? null : await this.remaining(me, other),
      messages: rows.map((m) => shown(m, me, quoted)),
      readUpTo: seen?.id ?? 0,
      hasMore: !cursor.after && rows.length === PAGE,
    };
  }

  /** The messages that rows answer, from the same chat. */
  private async quotes(rows: DirectMessage[], key: string) {
    const ids = [...new Set(rows.flatMap((m) => (m.replyToId ? [m.replyToId] : [])))];
    return new Map((ids.length ? await this.messages.find({ where: { pairKey: key, id: In(ids) } }) : []).map((q) => [q.id, q]));
  }

  private async storeFile(me: number, recipientId: number, file: MessageFileDto): Promise<MessageFile> {
    const size = decodedSize(file.data);
    if (size > MAX_FILE_BYTES) throw new BadRequestException('Tệp tối đa 8 MB.');
    if (!looksLike(file.mimeType, file.data)) throw new BadRequestException('Tệp không đúng định dạng.');
    const used = await this.files.createQueryBuilder('f').select('COALESCE(SUM(LENGTH(f.data)), 0)', 'total').where('f.senderId = :me', { me }).getRawOne<{ total: string }>();
    if ((Number(used?.total ?? 0) * 3) / 4 + size > MAX_STORED_BYTES) throw new BadRequestException('Bạn đã dùng hết dung lượng gửi tệp.');
    return this.files.save(this.files.create({ senderId: me, recipientId, name: file.name, mimeType: file.mimeType, data: file.data }));
  }

  async send(me: number, other: number, dto: SendMessageDto) {
    const { free } = await this.partner(me, other);
    if (!free && (await this.remaining(me, other)) === 0) {
      throw new ForbiddenException('Bạn ấy chưa trả lời. Đợi bạn ấy nhắn lại, hoặc kết bạn để nhắn tiếp nhé.');
    }
    const body = (dto.text ?? '').trim();
    if (!validSticker(body)) throw new BadRequestException('Nhãn dán này chưa dùng được.');
    const file = dto.file;
    if (dto.replyToId && !(await this.messages.exists({ where: { id: dto.replyToId, pairKey: pairKey(me, other) } }))) {
      throw new NotFoundException('Tin được trả lời không còn nữa.');
    }
    if (!body && !file) throw new BadRequestException('Tin nhắn đang trống.');
    const stored = file ? await this.storeFile(me, other, file) : null;
    const saved = await this.messages.save(
      this.messages.create({ senderId: me, recipientId: other, pairKey: pairKey(me, other), body, replyToId: dto.replyToId ?? null, fileId: stored?.id ?? null, fileName: stored?.name ?? null, fileType: stored?.mimeType ?? null }),
    );
    this.typers.get(pairKey(me, other))?.delete(me);
    return shown(saved, me, await this.quotes([saved], pairKey(me, other)));
  }

  /** For the two people of the chat, for everyone if posted in the public room (recipientId = 0), and for an admin when reported. */
  async file(me: number, id: string) {
    const file = await this.files.findOne({ where: { id } });
    if (file && file.recipientId !== 0 && file.senderId !== me && file.recipientId !== me) {
      const [self, reported] = await Promise.all([
        this.account(me),
        this.messages.findOne({ where: { fileId: id, reportedAt: Not(IsNull()) } }),
      ]);
      if (self.role !== UserRole.ADMIN || !reported) throw new NotFoundException('Không tìm thấy tệp.');
    }
    if (!file) throw new NotFoundException('Không tìm thấy tệp.');
    return { name: file.name, mimeType: file.mimeType, data: file.data };
  }

  async report(me: number, messageId: number) {
    const message = await this.messages.findOne({ where: { id: messageId, recipientId: me } });
    if (!message) throw new NotFoundException('Không tìm thấy tin nhắn.');
    if (!message.reportedAt) await this.messages.update(messageId, { reportedAt: new Date() });
    return { success: true };
  }

  async reports() {
    const rows = await this.messages.find({ where: { reportedAt: Not(IsNull()) }, order: { reportedAt: 'DESC' }, take: 100 });
    const people = new Map((await this.users.find({ where: { id: In([...rows.flatMap((m) => [m.senderId, m.recipientId]), 0]) } })).map((u) => [u.id, u]));
    const who = (id: number) => ({ id, name: people.get(id)?.name ?? 'Đã xóa', email: people.get(id)?.email ?? '' });
    return rows.map((m) => ({ id: m.id, text: m.body, file: shown(m, 0).file, createdAt: m.createdAt, reportedAt: m.reportedAt, sender: who(m.senderId), recipient: who(m.recipientId) }));
  }

  async dismissReport(messageId: number) {
    await this.messages.update(messageId, { reportedAt: null });
    return { success: true };
  }

  /** The same message to every other account, each in its own chat with the admin who sent it. */
  async announce(adminId: number, text: string) {
    const body = text.trim();
    if (!body) throw new BadRequestException('Thông báo đang trống.');
    const everyone = await this.users.find({ where: { id: Not(adminId), isLocked: false }, select: { id: true } });
    const rows = everyone.map((u) => ({ senderId: adminId, recipientId: u.id, pairKey: pairKey(adminId, u.id), body, announcement: true }));
    for (let i = 0; i < rows.length; i += 500) await this.messages.insert(rows.slice(i, i + 500));
    return { sent: rows.length };
  }
}
