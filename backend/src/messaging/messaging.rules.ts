export const MESSAGE_FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];
/** One file, decoded. */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
/** All the files one account has sent, kept in the database. */
export const MAX_STORED_BYTES = 100 * 1024 * 1024;
export const MAX_TEXT = 4000;
export const PAGE = 50;
/** One line in the community room. */
export const MAX_ROOM_TEXT = 500;
/** The pinned note: a welcome and the house rules, in the same column as a line. */
export const MAX_PINNED_TEXT = 500;
export const MAX_PENDING_REQUESTS = 50;

/** How many messages in a row a stranger from the community may send before the other answers. */
export const STRANGER_LIMIT = 3;

/** Stickers are sent as the text "sticker:<id>"; the pictures live in the app. Keep in step with frontend lib/stickers.ts. */
export const STICKER_IDS = ['hello', 'love', 'laugh', 'cool', 'cry', 'wow', 'thumbs', 'clap', 'fire', 'party', 'think', 'sleepy', 'study', 'coffee', 'heart', 'ok', 'sorry', 'strong', 'star', 'idea', 'cheer', 'hug', 'sweat', 'bye', 'hoc-bai', 'ganh-tui', 'dang-cay', 'ua-alo', 'xin-dap-an', 'ok-chot', 'seen-khong-rep', 'toang-roi', 'luoi-qua', 'dinh-qua', 'di-ngu', 'quyet-thang', 'yeu-qua', 'hun-cai', 'om-cai', 'thich-qua', 'khoc-huhu', 'cuoi-kha-kha', 'tym-ne', 'cam-on', 'thuong-thuong', 'yeah-vui-qua', 'xuc-dong', 'hun-cai-2'];
/** What a line in the room may be answered with. */
export const REACTION_EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

/** Text that claims to be a sticker must name one we have. */
export function validSticker(text: string): boolean {
  return !text.startsWith('sticker:') || STICKER_IDS.includes(text.slice('sticker:'.length));
}

export const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** Learners write to their friends; an admin can write to anyone, and anyone to an admin. */
export function mayMessage(meIsAdmin: boolean, otherIsAdmin: boolean, friends: boolean): boolean {
  return meIsAdmin || otherIsAdmin || friends;
}

/** Friends and admins write freely; a stranger may write a few messages in a row, then waits for an answer. */
export function strangerMayWrite(unanswered: number): boolean {
  return unanswered < STRANGER_LIMIT;
}

export const decodedSize = (base64: string) => Math.floor((base64.replace(/=+$/, '').length * 3) / 4);

/** Whether the data really is what its type says: the type is chosen by the sender's browser, not to be trusted. */
export function looksLike(mimeType: string, base64: string): boolean {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const head = Buffer.from(base64.slice(0, 16), 'base64');
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  if (mimeType === 'image/png') return starts(0x89, 0x50, 0x4e, 0x47);
  if (mimeType === 'image/jpeg') return starts(0xff, 0xd8, 0xff);
  if (mimeType === 'image/webp') return head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP';
  if (mimeType === 'application/pdf') return head.toString('latin1', 0, 4) === '%PDF';
  // a text file has no signature; binary data would hold zero bytes
  return mimeType === 'text/plain' && !Buffer.from(base64, 'base64').includes(0);
}

/** What the list of chats shows under a name. */
export function preview(body: string, fileName: string | null, fileType: string | null): string {
  if (body.startsWith('sticker:')) return 'Đã gửi một nhãn dán';
  const line = body.replace(/\s+/g, ' ').trim();
  if (line) return line.length > 80 ? line.slice(0, 79) + '…' : line;
  return fileType?.startsWith('image/') ? 'Đã gửi một ảnh' : `Đã gửi tệp ${fileName ?? ''}`.trim();
}
