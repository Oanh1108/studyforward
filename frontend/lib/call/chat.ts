import { STICKERS as SHARED_STICKERS } from '../stickers.ts';

/** What travels between the browsers of one call for its chat. Nothing of it is stored. */
export type ChatPacket =
  | { type: 'chat'; id: string; text?: string; sticker?: StickerKey }
  | { type: 'react'; mid: string; emoji: string; on: boolean }
  | { type: 'allow'; value: boolean }
  | { type: 'hello' };

/** The faces that can be put on a message. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🎉'];
/** The faces offered while writing. */
export const EMOJIS = ['😀', '😄', '😂', '🥰', '😍', '😎', '🤔', '😅', '😢', '😭', '😡', '😴', '👍', '👎', '👏', '🙏', '💪', '👋', '❤️', '🔥', '🎉', '✨', '💯', '📚'];
/** Stickers: the same pictures as the messages. Only the id travels. */
export type StickerKey = (typeof SHARED_STICKERS)[number]['id'];
export const STICKERS: Record<StickerKey, { src: string; label: string }> = Object.fromEntries(
  SHARED_STICKERS.map((s) => [s.id, { src: s.src, label: s.label }]),
) as Record<StickerKey, { src: string; label: string }>;

export const CHAT_TOPIC = 'chat';
export const CHAT_MAX = 500;

export const writePacket = (packet: ChatPacket) => new TextEncoder().encode(JSON.stringify(packet));

/** Another browser's bytes are not trusted: anything that is not one of ours is dropped. */
export function readPacket(bytes: Uint8Array): ChatPacket | null {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const { type, id, text, sticker, mid, emoji, on, value } = data as Record<string, unknown>;
  if (type === 'hello') return { type };
  if (type === 'allow' && typeof value === 'boolean') return { type, value };
  if (type === 'chat' && typeof id === 'string' && /^[\w-]{1,40}$/.test(id)) {
    if (typeof sticker === 'string' && Object.hasOwn(STICKERS, sticker)) return { type, id, sticker: sticker as StickerKey };
    if (typeof text === 'string' && text.trim()) return { type, id, text: text.trim().slice(0, CHAT_MAX) };
  }
  if (type === 'react' && typeof mid === 'string' && mid.length <= 100 && typeof emoji === 'string' && REACTIONS.includes(emoji) && typeof on === 'boolean') return { type, mid, emoji, on };
  return null;
}

/** Only the owner changes who may write; while writing is off, only the owner is heard. */
export const accepts = (packet: ChatPacket, fromOwner: boolean, allowed: boolean) =>
  packet.type === 'hello' || fromOwner || ((packet.type === 'chat' || packet.type === 'react') && allowed);
