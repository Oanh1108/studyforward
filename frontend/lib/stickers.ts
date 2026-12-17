/** Stickers are sent as the text "sticker:<id>". Keep the ids in step with backend messaging.rules.ts. */
/** A sticker is a picture (`src`) or, for the older ones, a single emoji (`glyph`). */
export interface Sticker {
  readonly id: string;
  readonly label: string;
  readonly src?: string;
  readonly glyph?: string;
}

/** The sticker pictures offered in the picker; the files are in public/stickers. */
export const STICKERS = [
  { id: 'hoc-bai', label: 'Học bài chưa??', src: '/stickers/hoc-bai.webp' },
  { id: 'ganh-tui', label: 'Gánh tui với!', src: '/stickers/ganh-tui.webp' },
  { id: 'dang-cay', label: 'Đang cày đây!', src: '/stickers/dang-cay.webp' },
  { id: 'ua-alo', label: 'Ủa alo???', src: '/stickers/ua-alo.webp' },
  { id: 'xin-dap-an', label: 'Xin đáp án với!', src: '/stickers/xin-dap-an.webp' },
  { id: 'ok-chot', label: 'OK chốt!', src: '/stickers/ok-chot.webp' },
  { id: 'seen-khong-rep', label: 'Seen không rep??', src: '/stickers/seen-khong-rep.webp' },
  { id: 'toang-roi', label: 'Toang rồi...', src: '/stickers/toang-roi.webp' },
  { id: 'luoi-qua', label: 'Lười quá...', src: '/stickers/luoi-qua.webp' },
  { id: 'dinh-qua', label: 'Đỉnh quá bạn ơi!', src: '/stickers/dinh-qua.webp' },
  { id: 'di-ngu', label: 'Đi ngủ đây! G9', src: '/stickers/di-ngu.webp' },
  { id: 'quyet-thang', label: 'Quyết thắng!', src: '/stickers/quyet-thang.webp' },
  { id: 'yeu-qua', label: 'Yêu quá đi!', src: '/stickers/yeu-qua.webp' },
  { id: 'hun-cai', label: 'Hun cái nè!', src: '/stickers/hun-cai.webp' },
  { id: 'om-cai', label: 'Ôm cái nào!', src: '/stickers/om-cai.webp' },
  { id: 'thich-qua', label: 'Thích quá đi!', src: '/stickers/thich-qua.webp' },
  { id: 'khoc-huhu', label: 'Khóc huhu...', src: '/stickers/khoc-huhu.webp' },
  { id: 'cuoi-kha-kha', label: 'Cười khà khà!', src: '/stickers/cuoi-kha-kha.webp' },
  { id: 'tym-ne', label: 'Tym nè!', src: '/stickers/tym-ne.webp' },
  { id: 'cam-on', label: 'Cảm ơn nhiều!', src: '/stickers/cam-on.webp' },
  { id: 'thuong-thuong', label: 'Thương thương', src: '/stickers/thuong-thuong.webp' },
  { id: 'yeah-vui-qua', label: 'Yeahhh! Vui quá!', src: '/stickers/yeah-vui-qua.webp' },
  { id: 'xuc-dong', label: 'Xúc động quá...', src: '/stickers/xuc-dong.webp' },
  { id: 'hun-cai-2', label: 'Thơm cái nè!', src: '/stickers/hun-cai-2.webp' },
] as const satisfies readonly Sticker[];

/** The first set of stickers, plain emoji. No longer offered, but messages that used them still show. */
const LEGACY_STICKERS = [
  { id: 'hello', glyph: '👋', label: 'Xin chào' },
  { id: 'love', glyph: '😍', label: 'Thích quá' },
  { id: 'laugh', glyph: '🤣', label: 'Cười xỉu' },
  { id: 'cool', glyph: '😎', label: 'Ngầu' },
  { id: 'cry', glyph: '😭', label: 'Khóc' },
  { id: 'wow', glyph: '😮', label: 'Wow' },
  { id: 'thumbs', glyph: '👍', label: 'Tuyệt' },
  { id: 'clap', glyph: '👏', label: 'Vỗ tay' },
  { id: 'fire', glyph: '🔥', label: 'Cháy' },
  { id: 'party', glyph: '🥳', label: 'Ăn mừng' },
  { id: 'think', glyph: '🤔', label: 'Suy nghĩ' },
  { id: 'sleepy', glyph: '😴', label: 'Buồn ngủ' },
  { id: 'study', glyph: '📚', label: 'Học bài' },
  { id: 'coffee', glyph: '☕', label: 'Cà phê' },
  { id: 'heart', glyph: '❤️', label: 'Yêu' },
  { id: 'ok', glyph: '🙆', label: 'Ok' },
  { id: 'sorry', glyph: '🙏', label: 'Xin lỗi' },
  { id: 'strong', glyph: '💪', label: 'Cố lên' },
  { id: 'star', glyph: '🌟', label: 'Ngôi sao' },
  { id: 'idea', glyph: '💡', label: 'Ý hay' },
  { id: 'cheer', glyph: '🎉', label: 'Chúc mừng' },
  { id: 'hug', glyph: '🤗', label: 'Ôm' },
  { id: 'sweat', glyph: '😅', label: 'Hú hồn' },
  { id: 'bye', glyph: '🫡', label: 'Tạm biệt' },
] as const satisfies readonly Sticker[];

/** The sticker a message is, or null when it is ordinary text. */
export function stickerOf(text: string): Sticker | null {
  if (!text.startsWith('sticker:')) return null;
  const id = text.slice('sticker:'.length);
  return STICKERS.find((s) => s.id === id) ?? LEGACY_STICKERS.find((s) => s.id === id) ?? null;
}

export const stickerText = (id: string) => `sticker:${id}`;

/** What a line in the room may be answered with. Keep in step with backend messaging.rules.ts. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🎉'] as const;

export const EMOJI_GROUPS: { name: string; emoji: string[] }[] = [
  { name: 'Mặt cười', emoji: '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😛 😜 🤪 🤗 🤔 😐 😶 🙄 😏 😴 😌 😎 🤓 🥳 😢 😭 😤 😡 🥺 😱 😳 🤯 😬'.split(' ') },
  { name: 'Cử chỉ', emoji: '👍 👎 👌 ✌️ 🤞 🤟 🤘 👏 🙌 🙏 💪 👋 🤝 ✍️ 👀 🧠'.split(' ') },
  { name: 'Trái tim', emoji: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💕 💖 💯 ✨ 🌟 ⭐ 🔥'.split(' ') },
  { name: 'Học tập', emoji: '📚 📖 ✏️ 📝 💡 🎧 🎤 🎯 🏆 🥇 ⏰ ☕ 🍵 🍀 🌸 🎉 🎂 🎁 📌 ✅ ❌ ❓ ❗ 🚀'.split(' ') },
];
