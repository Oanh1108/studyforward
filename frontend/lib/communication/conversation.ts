/** The scenarios of AI conversation practice and the rules of a conversation that do not need the screen. */

export type Level = 'A2' | 'B1' | 'B2';

export const SCENARIO_GROUPS = { daily: 'Đời sống', travel: 'Du lịch', work: 'Công việc', social: 'Học tập & xã hội' } as const;
export type ScenarioGroup = keyof typeof SCENARIO_GROUPS;

export interface Scenario {
  id: string;
  tag: string;
  title: string;
  desc: string;
  level: Level;
  role: string;
  /** Built-in scenarios only; an admin's scenario has none and is listed under all groups. */
  group?: ScenarioGroup;
  /** In the same order as the server's goals for this scenario. */
  goals: [string, string, string];
}

export const SCENARIOS: Scenario[] = [
  { id: 'coffee-shop', group: 'daily', tag: 'At a coffee shop', title: 'Quán cà phê', level: 'A2', role: 'Barista', desc: 'Gọi đồ uống, chọn cỡ ly, loại sữa và trả tiền.', goals: ['Gọi một món đồ uống', 'Chọn cỡ ly hoặc loại sữa', 'Hỏi giá hoặc thanh toán'] },
  { id: 'airport', group: 'travel', tag: 'At the airport', title: 'Sân bay', level: 'B1', role: 'Nhân viên hãng bay', desc: 'Làm thủ tục, ký gửi hành lý và hỏi cổng lên máy bay.', goals: ['Nói điểm đến và đưa giấy tờ', 'Ký gửi hành lý', 'Hỏi cổng hoặc giờ lên máy bay'] },
  { id: 'hotel', group: 'travel', tag: 'At a hotel', title: 'Khách sạn', level: 'A2', role: 'Lễ tân', desc: 'Nhận phòng, hỏi tiện nghi và nhờ hỗ trợ phòng.', goals: ['Nhận phòng đã đặt', 'Hỏi về bữa sáng hoặc tiện nghi', 'Nhờ một việc cho phòng của bạn'] },
  { id: 'interview', group: 'work', tag: 'Job interview', title: 'Phỏng vấn xin việc', level: 'B2', role: 'Người phỏng vấn', desc: 'Giới thiệu bản thân, kể kinh nghiệm và trả lời câu hỏi.', goals: ['Giới thiệu bản thân', 'Kể kinh nghiệm hoặc điểm mạnh', 'Hỏi lại nhà tuyển dụng một câu'] },
  { id: 'shopping', group: 'daily', tag: 'Shopping', title: 'Mua sắm', level: 'A2', role: 'Nhân viên bán hàng', desc: 'Hỏi cỡ, thử đồ, hỏi giá và thanh toán.', goals: ['Nói món bạn đang tìm', 'Hỏi cỡ, màu hoặc xin thử', 'Hỏi giá và trả tiền'] },
  { id: 'meeting', group: 'social', tag: 'Meeting someone new', title: 'Làm quen', level: 'A2', role: 'Người bạn mới', desc: 'Chào hỏi, bắt chuyện và chia sẻ sở thích.', goals: ['Giới thiệu bản thân', 'Nói về sở thích hoặc công việc', 'Hẹn giữ liên lạc'] },
  { id: 'restaurant', group: 'daily', tag: 'At a restaurant', title: 'Nhà hàng', level: 'B1', role: 'Bồi bàn', desc: 'Hỏi món đặc trưng, gọi món và xin hóa đơn.', goals: ['Hỏi món nên thử', 'Gọi món ăn và đồ uống', 'Xin hóa đơn'] },
  { id: 'directions', group: 'daily', tag: 'Asking for directions', title: 'Hỏi đường', level: 'A2', role: 'Người địa phương', desc: 'Hỏi đường đến ga tàu hoặc địa danh gần đó.', goals: ['Hỏi đường đến một nơi', 'Hỏi lại khoảng cách hoặc chỗ rẽ', 'Cảm ơn và chào tạm biệt'] },
  { id: 'supermarket', group: 'daily', tag: 'At the supermarket', title: 'Siêu thị', level: 'A2', role: 'Nhân viên siêu thị', desc: 'Tìm món hàng, hỏi khuyến mãi và tính tiền.', goals: ['Hỏi món hàng nằm ở đâu', 'Hỏi giá hoặc khuyến mãi', 'Thanh toán và xin túi'] },
  { id: 'pharmacy', group: 'daily', tag: 'At the pharmacy', title: 'Hiệu thuốc', level: 'A2', role: 'Dược sĩ', desc: 'Nói triệu chứng, mua thuốc và hỏi cách dùng.', goals: ['Nói bạn bị làm sao', 'Hỏi cách uống thuốc', 'Hỏi giá và trả tiền'] },
  { id: 'doctor', group: 'daily', tag: 'Seeing a doctor', title: 'Đi khám bệnh', level: 'B1', role: 'Bác sĩ', desc: 'Kể triệu chứng, trả lời câu hỏi và nghe dặn dò.', goals: ['Kể triệu chứng', 'Nói bạn bị từ bao giờ', 'Hỏi bác sĩ lời khuyên'] },
  { id: 'bank', group: 'daily', tag: 'At the bank', title: 'Ngân hàng', level: 'B1', role: 'Giao dịch viên', desc: 'Mở tài khoản, đổi tiền và hỏi phí.', goals: ['Nói việc bạn cần làm', 'Trả lời về giấy tờ cá nhân', 'Hỏi phí hoặc thời gian xử lý'] },
  { id: 'post-office', group: 'daily', tag: 'At the post office', title: 'Bưu điện', level: 'A2', role: 'Nhân viên bưu điện', desc: 'Gửi bưu kiện, chọn cách gửi và hỏi ngày nhận.', goals: ['Nói bạn muốn gửi gì và gửi đi đâu', 'Chọn gửi nhanh hay gửi thường', 'Hỏi giá hoặc ngày đến nơi'] },
  { id: 'haircut', group: 'daily', tag: 'At the hair salon', title: 'Tiệm cắt tóc', level: 'A2', role: 'Thợ cắt tóc', desc: 'Nói kiểu tóc bạn muốn và trò chuyện khi cắt.', goals: ['Nói kiểu tóc bạn muốn', 'Nói rõ độ dài hoặc màu', 'Nhận xét kết quả và trả tiền'] },
  { id: 'renting', group: 'daily', tag: 'Renting an apartment', title: 'Thuê nhà', level: 'B2', role: 'Chủ nhà', desc: 'Hỏi tiền thuê, điều kiện và thương lượng giá.', goals: ['Hỏi tiền thuê và tiền cọc', 'Hỏi về đồ đạc hoặc quy định', 'Thương lượng giá hoặc hẹn xem phòng'] },
  { id: 'phone-repair', group: 'daily', tag: 'At a phone repair shop', title: 'Sửa điện thoại', level: 'B1', role: 'Thợ sửa máy', desc: 'Mô tả lỗi máy, hỏi giá và thời gian sửa.', goals: ['Mô tả lỗi của máy', 'Hỏi chi phí sửa', 'Hỏi khi nào lấy được máy'] },
  { id: 'train-station', group: 'travel', tag: 'At the train station', title: 'Ga tàu', level: 'A2', role: 'Nhân viên bán vé', desc: 'Mua vé, hỏi giờ tàu và sân ga.', goals: ['Mua vé đến nơi bạn muốn', 'Hỏi giờ tàu chạy', 'Hỏi sân ga'] },
  { id: 'taxi', group: 'travel', tag: 'Taking a taxi', title: 'Đi taxi', level: 'A2', role: 'Tài xế taxi', desc: 'Nói nơi đến, trò chuyện trên đường và trả tiền.', goals: ['Nói nơi bạn muốn đến', 'Hỏi thời gian hoặc giá', 'Nhờ dừng xe và trả tiền'] },
  { id: 'immigration', group: 'travel', tag: 'At immigration', title: 'Nhập cảnh', level: 'B1', role: 'Cán bộ xuất nhập cảnh', desc: 'Trả lời về mục đích, thời gian và nơi ở.', goals: ['Nói mục đích chuyến đi', 'Nói bạn ở bao lâu', 'Nói bạn ở đâu'] },
  { id: 'lost-luggage', group: 'travel', tag: 'Lost luggage', title: 'Thất lạc hành lý', level: 'B1', role: 'Nhân viên hỗ trợ', desc: 'Báo mất vali, tả đồ và để lại địa chỉ.', goals: ['Báo hành lý chưa đến', 'Tả chiếc vali', 'Hỏi cách nhận lại'] },
  { id: 'car-rental', group: 'travel', tag: 'Renting a car', title: 'Thuê xe', level: 'B1', role: 'Nhân viên cho thuê xe', desc: 'Chọn xe, hỏi bảo hiểm và giờ trả xe.', goals: ['Nói loại xe và số ngày', 'Hỏi bảo hiểm', 'Hỏi nơi và giờ trả xe'] },
  { id: 'tour', group: 'travel', tag: 'Booking a tour', title: 'Đặt tour', level: 'B1', role: 'Nhân viên du lịch', desc: 'Hỏi lịch trình, giá và đặt chỗ.', goals: ['Hỏi tour có gì', 'Hỏi giá gồm những gì', 'Đặt chỗ cho ngày bạn chọn'] },
  { id: 'hotel-problem', group: 'travel', tag: 'A problem at the hotel', title: 'Phàn nàn khách sạn', level: 'B2', role: 'Quản lý khách sạn', desc: 'Nêu vấn đề phòng ở và yêu cầu cách xử lý.', goals: ['Nói vấn đề bạn gặp', 'Yêu cầu cách giải quyết', 'Thương lượng bồi thường hoặc đổi phòng'] },
  { id: 'museum', group: 'travel', tag: 'At the museum', title: 'Bảo tàng', level: 'A2', role: 'Nhân viên quầy vé', desc: 'Mua vé, hỏi giờ mở cửa và khu trưng bày.', goals: ['Mua vé vào cửa', 'Hỏi giờ đóng cửa', 'Hỏi khu nên xem'] },
  { id: 'first-day', group: 'work', tag: 'First day at work', title: 'Ngày đầu đi làm', level: 'A2', role: 'Đồng nghiệp', desc: 'Chào đồng nghiệp, hỏi chỗ ngồi và công việc.', goals: ['Giới thiệu bản thân', 'Hỏi về công việc của bạn', 'Hỏi giờ nghỉ hoặc đồ dùng ở đâu'] },
  { id: 'team-meeting', group: 'work', tag: 'Team meeting', title: 'Họp nhóm', level: 'B2', role: 'Trưởng nhóm', desc: 'Báo cáo tiến độ, nêu khó khăn và đề xuất.', goals: ['Báo cáo việc đã làm', 'Nêu một khó khăn', 'Đề xuất cách giải quyết'] },
  { id: 'work-call', group: 'work', tag: 'Business phone call', title: 'Điện thoại công việc', level: 'B1', role: 'Lễ tân công ty', desc: 'Xin gặp đúng người, để lại lời nhắn.', goals: ['Nói bạn là ai và cần gặp ai', 'Để lại lời nhắn', 'Xác nhận số điện thoại hoặc giờ gọi lại'] },
  { id: 'time-off', group: 'work', tag: 'Asking for time off', title: 'Xin nghỉ phép', level: 'B1', role: 'Quản lý', desc: 'Xin nghỉ, nêu lý do và bàn giao việc.', goals: ['Xin nghỉ và nói ngày nghỉ', 'Nêu lý do', 'Nói ai làm thay việc của bạn'] },
  { id: 'presentation', group: 'work', tag: 'Giving a presentation', title: 'Thuyết trình', level: 'B2', role: 'Người nghe đặt câu hỏi', desc: 'Giới thiệu đề tài và trả lời câu hỏi.', goals: ['Giới thiệu đề tài', 'Trình bày ý chính', 'Trả lời một câu hỏi khó'] },
  { id: 'complaint-call', group: 'work', tag: 'Handling a complaint', title: 'Xử lý khiếu nại', level: 'B2', role: 'Khách hàng không hài lòng', desc: 'Bạn là nhân viên, xoa dịu và giải quyết cho khách.', goals: ['Xin lỗi và hỏi rõ vấn đề', 'Đưa ra cách giải quyết', 'Xác nhận khách đồng ý'] },
  { id: 'it-support', group: 'work', tag: 'IT help desk', title: 'Nhờ hỗ trợ kỹ thuật', level: 'B1', role: 'Nhân viên IT', desc: 'Máy tính lỗi: mô tả và làm theo hướng dẫn.', goals: ['Mô tả lỗi máy tính', 'Nói bạn đã thử gì', 'Xác nhận đã sửa được hoặc hẹn lại'] },
  { id: 'classmate', group: 'social', tag: 'Talking with a classmate', title: 'Bạn cùng lớp', level: 'A2', role: 'Bạn học', desc: 'Hỏi bài, nói về môn học và hẹn học chung.', goals: ['Hỏi về bài tập', 'Nói môn bạn thích', 'Hẹn học cùng'] },
  { id: 'library', group: 'social', tag: 'At the library', title: 'Thư viện', level: 'A2', role: 'Thủ thư', desc: 'Làm thẻ, mượn sách và hỏi hạn trả.', goals: ['Hỏi một cuốn sách', 'Hỏi cách mượn hoặc làm thẻ', 'Hỏi hạn trả'] },
  { id: 'teacher', group: 'social', tag: 'Talking to a teacher', title: 'Trao đổi với giáo viên', level: 'B1', role: 'Giáo viên', desc: 'Hỏi bài chưa hiểu, xin thêm hạn nộp.', goals: ['Nói phần bạn chưa hiểu', 'Xin lời khuyên học tập', 'Xin gia hạn bài tập'] },
  { id: 'weekend', group: 'social', tag: 'Weekend plans', title: 'Hẹn đi chơi', level: 'A2', role: 'Bạn thân', desc: 'Rủ bạn đi chơi, chọn giờ và địa điểm.', goals: ['Rủ bạn làm một việc', 'Chốt giờ hẹn', 'Chốt nơi gặp'] },
  { id: 'party', group: 'social', tag: 'At a house party', title: 'Dự tiệc', level: 'B1', role: 'Chủ nhà', desc: 'Chào chủ nhà, khen và kể chuyện.', goals: ['Cảm ơn lời mời', 'Khen nhà hoặc món ăn', 'Kể một chuyện gần đây'] },
  { id: 'hobbies', group: 'social', tag: 'Talking about hobbies', title: 'Nói về sở thích', level: 'A2', role: 'Người bạn mới', desc: 'Chia sẻ sở thích và hỏi lại người kia.', goals: ['Nói sở thích của bạn', 'Nói bạn làm việc đó bao lâu một lần', 'Hỏi sở thích của người kia'] },
  { id: 'gym', group: 'social', tag: 'At the gym', title: 'Phòng tập', level: 'B1', role: 'Huấn luyện viên', desc: 'Nói mục tiêu tập, hỏi lịch và gói hội viên.', goals: ['Nói mục tiêu tập luyện', 'Hỏi nên tập thế nào', 'Hỏi giá gói tập'] },
  { id: 'neighbor', group: 'social', tag: 'Talking to a neighbour', title: 'Hàng xóm', level: 'B1', role: 'Người hàng xóm', desc: 'Làm quen, nhờ giúp và nói khéo chuyện ồn.', goals: ['Chào và bắt chuyện', 'Nhờ một việc nhỏ', 'Góp ý lịch sự về tiếng ồn'] },
  { id: 'movie', group: 'social', tag: 'Discussing a movie', title: 'Bàn về phim', level: 'B2', role: 'Bạn mê phim', desc: 'Kể nội dung, nêu ý kiến và tranh luận nhẹ.', goals: ['Tóm tắt một bộ phim', 'Nêu ý kiến và lý do', 'Đồng ý hoặc phản biện lịch sự'] },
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
