import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { DirectMessage, Friendship, MessageFile } from './messaging.entity.js';
import type { SendMessageDto } from './messaging.dto.js';
import { decodedSize, looksLike, MAX_FILE_BYTES, MAX_PENDING_REQUESTS, MAX_STORED_BYTES, mayMessage, PAGE, pairKey, preview } from './messaging.rules.js';

/** The same answer whether or not the address has an account, so that addresses cannot be tried one by one. */
const REQUEST_SENT = { message: 'Nếu email này có tài khoản, lời mời kết bạn đã được gửi.' };

const person = (u: User) => ({ id: u.id, name: u.name, avatar: u.avatar || '', isAdmin: u.role === UserRole.ADMIN });

const shown = (m: DirectMessage, me: number) => ({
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
  constructor(
    @InjectRepository(Friendship) private readonly friendships: Repository<Friendship>,
    @InjectRepository(DirectMessage) private readonly messages: Repository<DirectMessage>,
    @InjectRepository(MessageFile) private readonly files: Repository<MessageFile>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  private async account(id: number): Promise<User> {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Không tìm thấy người này.');
    return user;
  }

  /** The other account, only if this one is allowed to talk with it. */
  private async partner(me: number, other: number): Promise<User> {
    if (me === other) throw new BadRequestException('Không thể tự nhắn cho chính mình.');
    const [mine, theirs, friendship] = await Promise.all([
      this.account(me),
      this.users.findOne({ where: { id: other } }),
      this.friendships.findOne({ where: { pairKey: pairKey(me, other), status: 'accepted' } }),
    ]);
    // the same refusal for a stranger and for no account at all
    if (!theirs || !mayMessage(mine.role === UserRole.ADMIN, theirs.role === UserRole.ADMIN, Boolean(friendship))) {
      throw new ForbiddenException('Hai bạn chưa là bạn bè nên chưa nhắn tin được.');
    }
    return theirs;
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
    const ids = new Set<number>([...friendIds, ...admins.map((a) => a.id), ...(isAdmin ? [...lastWith.keys()] : [])]);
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
        return user ? [{ id: f.id, name: user.name, avatar: user.avatar || '', email: user.email }] : [];
      }),
    };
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
    const them = await this.partner(me, other);
    const key = pairKey(me, other);
    const rows = cursor.after
      ? await this.messages.find({ where: { pairKey: key, id: MoreThan(cursor.after) }, order: { id: 'ASC' }, take: PAGE })
      : (await this.messages.find({ where: { pairKey: key, ...(cursor.before ? { id: LessThan(cursor.before) } : {}) }, order: { id: 'DESC' }, take: PAGE })).reverse();
    await this.messages.update({ pairKey: key, recipientId: me, readAt: IsNull() }, { readAt: new Date() });
    // the last of my messages the other has read, so a poll can update the ticks of older ones
    const seen = await this.messages.findOne({ where: { pairKey: key, senderId: me, readAt: Not(IsNull()) }, order: { id: 'DESC' } });
    return {
      with: person(them),
      messages: rows.map((m) => shown(m, me)),
      readUpTo: seen?.id ?? 0,
      hasMore: !cursor.after && rows.length === PAGE,
    };
  }

  async send(me: number, other: number, dto: SendMessageDto) {
    await this.partner(me, other);
    const body = (dto.text ?? '').trim();
    const file = dto.file;
    if (!body && !file) throw new BadRequestException('Tin nhắn đang trống.');
    let stored: MessageFile | null = null;
    if (file) {
      const size = decodedSize(file.data);
      if (size > MAX_FILE_BYTES) throw new BadRequestException('Tệp tối đa 8 MB.');
      if (!looksLike(file.mimeType, file.data)) throw new BadRequestException('Tệp không đúng định dạng.');
      const used = await this.files.createQueryBuilder('f').select('COALESCE(SUM(LENGTH(f.data)), 0)', 'total').where('f.senderId = :me', { me }).getRawOne<{ total: string }>();
      if ((Number(used?.total ?? 0) * 3) / 4 + size > MAX_STORED_BYTES) throw new BadRequestException('Bạn đã dùng hết dung lượng gửi tệp.');
      stored = await this.files.save(this.files.create({ senderId: me, recipientId: other, name: file.name, mimeType: file.mimeType, data: file.data }));
    }
    const saved = await this.messages.save(
      this.messages.create({ senderId: me, recipientId: other, pairKey: pairKey(me, other), body, fileId: stored?.id ?? null, fileName: stored?.name ?? null, fileType: stored?.mimeType ?? null }),
    );
    return shown(saved, me);
  }

  /** For the two people of the chat, and for an admin only when the message carrying it was reported. */
  async file(me: number, id: string) {
    const file = await this.files.findOne({ where: { id } });
    if (file && file.senderId !== me && file.recipientId !== me) {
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
