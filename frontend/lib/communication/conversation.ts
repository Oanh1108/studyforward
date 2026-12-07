/** The scenarios of AI conversation practice and the rules of a conversation that do not need the screen. */

export type Level = 'A2' | 'B1' | 'B2';

export interface Scenario {
  id: string;
  tag: string;
  title: string;
  desc: string;
  level: Level;
  role: string;
  /** In the same order as the server's goals for this scenario. */
  goals: [string, string, string];
}

export const SCENARIOS: Scenario[] = [
  { id: 'coffee-shop', tag: 'At a coffee shop', title: 'Quán cà phê', level: 'A2', role: 'Barista', desc: 'Gọi đồ uống, chọn cỡ ly, loại sữa và trả tiền.', goals: ['Gọi một món đồ uống', 'Chọn cỡ ly hoặc loại sữa', 'Hỏi giá hoặc thanh toán'] },
  { id: 'airport', tag: 'At the airport', title: 'Sân bay', level: 'B1', role: 'Nhân viên hãng bay', desc: 'Làm thủ tục, ký gửi hành lý và hỏi cổng lên máy bay.', goals: ['Nói điểm đến và đưa giấy tờ', 'Ký gửi hành lý', 'Hỏi cổng hoặc giờ lên máy bay'] },
  { id: 'hotel', tag: 'At a hotel', title: 'Khách sạn', level: 'A2', role: 'Lễ tân', desc: 'Nhận phòng, hỏi tiện nghi và nhờ hỗ trợ phòng.', goals: ['Nhận phòng đã đặt', 'Hỏi về bữa sáng hoặc tiện nghi', 'Nhờ một việc cho phòng của bạn'] },
  { id: 'interview', tag: 'Job interview', title: 'Phỏng vấn xin việc', level: 'B2', role: 'Người phỏng vấn', desc: 'Giới thiệu bản thân, kể kinh nghiệm và trả lời câu hỏi.', goals: ['Giới thiệu bản thân', 'Kể kinh nghiệm hoặc điểm mạnh', 'Hỏi lại nhà tuyển dụng một câu'] },
  { id: 'shopping', tag: 'Shopping', title: 'Mua sắm', level: 'A2', role: 'Nhân viên bán hàng', desc: 'Hỏi cỡ, thử đồ, hỏi giá và thanh toán.', goals: ['Nói món bạn đang tìm', 'Hỏi cỡ, màu hoặc xin thử', 'Hỏi giá và trả tiền'] },
  { id: 'meeting', tag: 'Meeting someone new', title: 'Làm quen', level: 'A2', role: 'Người bạn mới', desc: 'Chào hỏi, bắt chuyện và chia sẻ sở thích.', goals: ['Giới thiệu bản thân', 'Nói về sở thích hoặc công việc', 'Hẹn giữ liên lạc'] },
  { id: 'restaurant', tag: 'At a restaurant', title: 'Nhà hàng', level: 'B1', role: 'Bồi bàn', desc: 'Hỏi món đặc trưng, gọi món và xin hóa đơn.', goals: ['Hỏi món nên thử', 'Gọi món ăn và đồ uống', 'Xin hóa đơn'] },
  { id: 'directions', tag: 'Asking for directions', title: 'Hỏi đường', level: 'A2', role: 'Người địa phương', desc: 'Hỏi đường đến ga tàu hoặc địa danh gần đó.', goals: ['Hỏi đường đến một nơi', 'Hỏi lại khoảng cách hoặc chỗ rẽ', 'Cảm ơn và chào tạm biệt'] },
];

export interface Feedback {
  correction?: string;
  tip?: string;
}

export interface Suggestion {
  en: string;
  vi: string;
}

export interface Word {
  word: string;
  ipa: string;
  meaning: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  textVi?: string;
  time: number;
  /** A learner's message the AI has not answered because the request failed. */
  failed?: boolean;
  /** Shown under the learner's own message. */
  feedback?: Feedback;
}

export interface Conversation {
  messages: Message[];
  suggestions: Suggestion[];
  words: Word[];
  goals: number[];
  xp: number;
}

export const emptyConversation = (): Conversation => ({ messages: [], suggestions: [], words: [], goals: [], xp: 0 });

const HISTORY_LIMIT = 20;
export const MAX_MESSAGE_CHARS = 500;

/** What is sent to the server: the recent turns, ending with the message waiting for an answer. */
export function toApiMessages(messages: Message[]): { role: 'user' | 'model'; text: string }[] {
  return messages.slice(-HISTORY_LIMIT).map((m) => ({ role: m.role, text: m.text.slice(0, 1000) }));
}

/** Puts a reply into the conversation: the correction belongs to the learner's message it is about. */
export function applyReply(
  conversation: Conversation,
  reply: { reply: string; replyVi?: string; suggestions?: Suggestion[]; vocabulary?: Word[]; feedback?: Feedback; goalsDone?: number[]; xpEarned?: number },
  id: string,
  time: number,
): Conversation {
  const last = conversation.messages.at(-1);
  const hasFeedback = !!(reply.feedback?.correction || reply.feedback?.tip);
  const messages = conversation.messages.map((m) =>
    m === last && m.role === 'user' ? { ...m, failed: false, feedback: hasFeedback ? reply.feedback : undefined } : m,
  );
  const fresh = reply.vocabulary ?? [];
  const seen = new Set(fresh.map((w) => w.word.toLowerCase()));
  return {
    messages: [...messages, { id, role: 'model', text: reply.reply, textVi: reply.replyVi, time }],
    suggestions: reply.suggestions ?? [],
    words: [...fresh, ...conversation.words.filter((w) => !seen.has(w.word.toLowerCase()))].slice(0, 12),
    goals: [...new Set([...conversation.goals, ...(reply.goalsDone ?? [])])].sort(),
    xp: conversation.xp + (reply.xpEarned ?? 0),
  };
}

export const spokenTurns = (c: Conversation) => c.messages.filter((m) => m.role === 'user' && !m.failed).length;

/** Messages the AI suggested a better wording for. */
export const corrections = (c: Conversation) =>
  c.messages.filter((m): m is Message & { feedback: Feedback } => m.role === 'user' && !!m.feedback?.correction);

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const key = (owner: string, scenarioId: string) => `communication:v1:${owner}:${scenarioId}`;

/** Keeps a conversation the learner has taken part in, per account and scenario, so it can be continued. */
export function saveConversation(storage: Storage, owner: string, scenarioId: string, c: Conversation): void {
  try {
    if (c.messages.some((m) => m.role === 'user')) storage.setItem(key(owner, scenarioId), JSON.stringify(c));
  } catch {
    // Storage blocked or full: the conversation just cannot be continued later.
  }
}

export function loadConversation(storage: Storage, owner: string, scenarioId: string): Conversation | null {
  try {
    const v = JSON.parse(storage.getItem(key(owner, scenarioId)) ?? 'null') as Conversation | null;
    if (!v || !Array.isArray(v.messages) || v.messages.length === 0) return null;
    return {
      ...emptyConversation(),
      ...v,
      messages: v.messages.filter((m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string'),
    };
  } catch {
    return null;
  }
}

export function clearConversation(storage: Storage, owner: string, scenarioId: string): void {
  try {
    storage.removeItem(key(owner, scenarioId));
  } catch {
    /* nothing to clear */
  }
}
