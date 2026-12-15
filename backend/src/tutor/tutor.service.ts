import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { geminiStream } from '../common/gemini.js';
import { awardStudy } from '../common/award-study.js';
import { dayKey } from '../common/day.js';
import { inCourseLanguage, type CourseLanguage } from '../common/course-language.js';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { TutorAttachment, TutorConversation, type TutorAttachmentRef, type TutorMessage } from './tutor.entity.js';
import type { TutorChatDto } from './tutor.dto.js';
import {
  MAX_ATTACHMENT_BYTES, MAX_CONVERSATIONS, MAX_MESSAGES, META_MARK, ReplySplitter, recentFileIds, titleFrom, toContents,
} from './tutor.rules.js';

const XP_PER_MESSAGE = 2;
const XP_MESSAGES_PER_DAY = 30;
/** Wait for a model to start, then the longest silence allowed in the middle of an answer. */
const START_LIMIT_MS = 30_000;
const IDLE_LIMIT_MS = 30_000;

const SYSTEM = `You are a friendly, patient English tutor and study buddy for Vietnamese learners on a study website. You chat casually in English and answer questions about words, grammar, TOEIC and study tips, and you explain any picture or document the learner sends (for example a photo of an exercise).

How to write the reply:
- Ordinary chat: natural English at B1 level, 1-3 short sentences, and keep the conversation going.
- A question about English, a request for explanation, or a message written in Vietnamese: explain clearly in Vietnamese, with the English words and examples in English. Be as detailed as the question needs, not more.
- You may use Markdown: headings, bold, lists, tables, code blocks.
- Never claim to have read a file you were not given.

After the reply, on a new line, write ${META_MARK} followed by one line of JSON and nothing else:
{"replyVi":"","correction":"","tip":"","structure":{"pattern":"","meaning":"","examples":[]}}
- replyVi: Vietnamese translation of your reply, only when the reply is in English; otherwise "".
- correction: if the learner's last message was English with a mistake or sounded unnatural, a better version; if it was a Vietnamese sentence they want to say, how to say it in English; otherwise "".
- tip: a short explanation in Vietnamese of the correction, or "".
- structure: only when correction is not "", the one grammar pattern the learner most needs from it. pattern: the English pattern, for example "would like to + verb"; meaning: when to use it, in one short Vietnamese sentence; examples: exactly 2 short everyday English sentences using it. Otherwise {"pattern":"","meaning":"","examples":[]}.`;

export interface Turn {
  conversation: TutorConversation;
  isNew: boolean;
  /** The learner asked for an answer they already had to be written again. */
  again?: boolean;
  /** The course this turn was asked in. */
  language?: CourseLanguage;
}

export type TutorEvent =
  | { type: 'start'; conversation: { id: string; title: string }; messages: TutorMessage[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; messages: TutorMessage[]; xpEarned: number }
  | { type: 'error'; message: string };

@Injectable()
export class TutorService {
  private readonly logger = new Logger(TutorService.name);
  private readonly rewards = new Map<number, { day: string; count: number }>();

  constructor(
    @InjectRepository(TutorConversation)
    private readonly conversations: Repository<TutorConversation>,
    @InjectRepository(TutorAttachment)
    private readonly files: Repository<TutorAttachment>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(UserActivityLog)
    private readonly activityRepo: Repository<UserActivityLog>,
  ) {}

  list(userId: number) {
    return this.conversations.find({
      where: { userId },
      select: { id: true, title: true, updatedAt: true },
      order: { updatedAt: 'DESC' },
      take: MAX_CONVERSATIONS,
    });
  }

  async get(userId: number, id: string): Promise<TutorConversation> {
    const row = await this.conversations.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Không tìm thấy cuộc trò chuyện.');
    return row;
  }

  async rename(userId: number, id: string, title: string) {
    const row = await this.get(userId, id);
    const name = title.replace(/\s+/g, ' ').trim();
    if (!name) throw new BadRequestException('Tên không được để trống.');
    await this.conversations.update(row.id, { title: name });
    return { id: row.id, title: name };
  }

  async remove(userId: number, id: string) {
    const row = await this.get(userId, id);
    await this.files.delete({ conversationId: row.id, userId });
    await this.conversations.delete(row.id);
    return { success: true };
  }

  async file(userId: number, id: string) {
    const row = await this.files.findOne({ where: { id, userId } });
    if (!row) throw new NotFoundException('Không tìm thấy tệp.');
    return { name: row.name, mimeType: row.mimeType, data: row.data };
  }

  /** Stores the learner's side of the turn. Everything that can be refused is refused here, before any streaming. */
  async prepare(userId: number, dto: TutorChatDto): Promise<Turn> {
    if (!process.env.GEMINI_API_KEY) throw new ServiceUnavailableException('Máy chủ chưa được cấu hình trợ lý AI.');
    const existing = dto.conversationId ? await this.get(userId, dto.conversationId) : null;
    let messages = existing?.messages ?? [];

    if (dto.regenerate) {
      const before = messages.length;
      while (messages.length && messages[messages.length - 1].role === 'model') messages = messages.slice(0, -1);
      if (!existing || !messages.length) throw new BadRequestException('Chưa có câu nào để trả lời lại.');
      existing.messages = messages;
      // not saved yet: the old answer stays until the new one has arrived
      return { conversation: existing, isNew: false, again: messages.length < before, language: dto.language };
    }

    const said = (dto.text ?? '').trim();
    const files = dto.files ?? [];
    let kept: TutorAttachmentRef[] = [];
    let dropped: TutorMessage[] = [];
    if (dto.editIndex !== undefined) {
      const old = messages[dto.editIndex];
      if (!existing || old?.role !== 'user') throw new BadRequestException('Không sửa được tin nhắn này.');
      kept = old.attachments ?? []; // editing the words keeps the files that came with them
      dropped = messages.slice(dto.editIndex + 1);
      messages = messages.slice(0, dto.editIndex);
    }
    if (!said && !files.length && !kept.length) throw new BadRequestException('Tin nhắn đang trống.');
    if (files.reduce((sum, f) => sum + (f.data.length * 3) / 4, 0) > MAX_ATTACHMENT_BYTES) {
      throw new BadRequestException('Tổng dung lượng tệp tối đa 8 MB.');
    }
    if (messages.length >= MAX_MESSAGES) throw new BadRequestException('Cuộc trò chuyện này đã quá dài. Hãy mở cuộc mới.');

    let conversation = existing;
    if (!conversation) {
      await this.makeRoom(userId);
      conversation = await this.conversations.save(
        this.conversations.create({ userId, title: titleFrom(said, files[0]?.name), messages: [] }),
      );
    }
    const added: TutorAttachmentRef[] = [];
    for (const f of files) {
      const row = await this.files.save(
        this.files.create({ conversationId: conversation.id, userId, name: f.name, mimeType: f.mimeType, data: f.data }),
      );
      added.push({ id: row.id, name: row.name, mimeType: row.mimeType });
    }
    const orphans = dropped.flatMap((m) => (m.attachments ?? []).map((a) => a.id));
    if (orphans.length) await this.files.delete({ id: In(orphans), userId });

    const attachments = [...kept, ...added];
    conversation.messages = [...messages, { role: 'user', text: said, ...(attachments.length ? { attachments } : {}) }];
    return { conversation: await this.conversations.save(conversation), isNew: !existing, language: dto.language };
  }

  /** Streams the tutor's answer to the last message and saves what was said, even when the learner stops it. */
  async answer(userId: number, turn: Turn, stop: AbortSignal, emit: (event: TutorEvent) => void): Promise<void> {
    const { conversation } = turn;
    const messages = [...conversation.messages];
    emit({ type: 'start', conversation: { id: conversation.id, title: conversation.title }, messages });

    const splitter = new ReplySplitter();
    const idle = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => idle.abort(), IDLE_LIMIT_MS);
    };
    let failed = false;
    try {
      const ids = recentFileIds(messages);
      const rows = ids.length ? await this.files.find({ where: { id: In(ids), userId } }) : [];
      const response = await geminiStream(
        process.env.GEMINI_API_KEY!,
        JSON.stringify({
          systemInstruction: { parts: [{ text: inCourseLanguage(SYSTEM, turn.language) }] },
          contents: toContents(messages, new Map(rows.map((r) => [r.id, r]))),
          generationConfig: { temperature: 0.7, maxOutputTokens: 6000 },
        }),
        AbortSignal.any([stop, idle.signal]),
        START_LIMIT_MS,
      );
      if (!response.ok || !response.body) throw new Error(`Gemini answered ${response.status}: ${(await response.text()).slice(0, 300)}`);

      const decoder = new TextDecoder();
      let buffer = '';
      wait();
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        wait();
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const parts = (JSON.parse(line.slice(5)) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }).candidates?.[0]?.content?.parts ?? [];
          const text = splitter.push(parts.filter((p) => !p.thought).map((p) => p.text ?? '').join(''));
          if (text) emit({ type: 'delta', text });
        }
      }
    } catch (error) {
      if (!stop.aborted) {
        failed = true;
        this.logger.error(`Tutor reply failed: ${(error as Error).message}`);
      }
    } finally {
      clearTimeout(timer);
    }

    const result = splitter.result();
    if (!result.reply) {
      // the learner's message stays saved, so "try again" only has to ask for the answer
      if (!stop.aborted) emit({ type: 'error', message: 'Trợ lý AI đang bận. Bạn bấm Thử lại sau ít phút nhé.' });
      return;
    }
    const reply: TutorMessage = {
      role: 'model',
      text: result.reply,
      ...(result.textVi ? { textVi: result.textVi } : {}),
      ...(stop.aborted || failed ? { stopped: true } : {}),
    };
    const last = messages[messages.length - 1];
    if (result.correction) messages[messages.length - 1] = { ...last, correction: result.correction, tip: result.tip, structure: result.structure };
    const saved = [...messages, reply];
    await this.conversations.update(conversation.id, { messages: saved });
    // writing an answer again is not more study
    const xpEarned = turn.again ? 0 : await this.reward(userId);
    emit({ type: 'done', messages: saved, xpEarned });
  }

  /** Keeps a person's list at its limit by forgetting the chats not touched for the longest. */
  private async makeRoom(userId: number) {
    const extra = await this.conversations.find({
      where: { userId },
      select: { id: true },
      order: { updatedAt: 'DESC' },
      skip: MAX_CONVERSATIONS - 1,
    });
    if (!extra.length) return;
    const ids = extra.map((c) => c.id);
    await this.files.delete({ conversationId: In(ids), userId });
    await this.conversations.delete({ id: In(ids), userId });
  }

  private async reward(userId: number): Promise<number> {
    const day = dayKey();
    const entry = this.rewards.get(userId);
    const count = entry?.day === day ? entry.count : 0;
    if (count >= XP_MESSAGES_PER_DAY) return 0;
    this.rewards.set(userId, { day, count: count + 1 });
    try {
      await awardStudy(this.userRepo, this.activityRepo, userId, XP_PER_MESSAGE);
      return XP_PER_MESSAGE;
    } catch (error) {
      this.logger.warn(`Could not record study for user ${userId}: ${(error as Error).message}`);
      return 0;
    }
  }
}
