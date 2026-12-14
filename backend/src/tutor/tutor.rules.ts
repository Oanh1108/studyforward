import type { TutorMessage, TutorStructure } from './tutor.entity.js';

export const ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];
export const MAX_ATTACHMENTS = 3;
/** All files of one message together, decoded. */
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const MAX_MESSAGES = 200;
export const MAX_CONVERSATIONS = 100;
/** How much of the conversation the model is shown, and how many of its earlier files. */
const HISTORY_LIMIT = 20;
const HISTORY_FILES = 4;

/** Separates the reply, which is shown as it arrives, from the translation and correction that follow it. */
export const META_MARK = '<<<META>>>';

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function mostlyVietnamese(text: string): boolean {
  const words = text.normalize('NFC').split(/\s+/).filter((w) => /\p{L}/u.test(w));
  return words.length > 0 && words.filter((w) => VIETNAMESE.test(w)).length / words.length >= 0.2;
}

/** Feeds on the model's stream and lets through only the reply, never the mark or what comes after it. */
export class ReplySplitter {
  private all = '';
  private shown = 0;

  push(chunk: string): string {
    this.all += chunk;
    const mark = this.all.indexOf(META_MARK);
    let end = mark >= 0 ? mark : this.all.length;
    if (mark < 0) {
      // the end of the text may be the first letters of the mark: hold them back until the next piece
      for (let n = Math.min(META_MARK.length - 1, this.all.length); n > 0; n--) {
        if (META_MARK.startsWith(this.all.slice(-n))) {
          end = this.all.length - n;
          break;
        }
      }
    }
    if (end <= this.shown) return '';
    const out = this.all.slice(this.shown, end);
    this.shown = end;
    return out;
  }

  /** The whole reply and whatever the model said about it (empty if it was cut off or malformed). */
  result(): { reply: string; textVi: string; correction: string; tip: string; structure?: TutorStructure } {
    const mark = this.all.indexOf(META_MARK);
    const reply = (mark >= 0 ? this.all.slice(0, mark) : this.all.slice(0, this.shown)).trim();
    let meta: Record<string, unknown> = {};
    if (mark >= 0) {
      const json = this.all.slice(mark + META_MARK.length).match(/\{[\s\S]*\}/)?.[0];
      try {
        meta = JSON.parse(json ?? '{}') as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }
    const field = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const correction = field(meta.correction, 500);
    const raw = (meta.structure ?? {}) as Record<string, unknown>;
    const pattern = field(raw.pattern, 200);
    const examples = (Array.isArray(raw.examples) ? raw.examples : []).map((e) => field(e, 200)).filter(Boolean).slice(0, 3);
    const structure = correction && pattern ? { pattern, meaning: field(raw.meaning, 300), examples } : undefined;
    // the model sometimes translates an answer that is already in Vietnamese
    const textVi = mostlyVietnamese(reply) ? '' : field(meta.replyVi, 6000);
    return { reply, textVi, correction, tip: field(meta.tip, 500), ...(structure ? { structure } : {}) };
  }
}

/** A short name for the list of chats, taken from the first thing the learner sent. */
export function titleFrom(text: string, fileName?: string): string {
  const line = text.replace(/\s+/g, ' ').trim() || (fileName ?? '').trim() || 'Cuộc trò chuyện mới';
  return line.length > 60 ? line.slice(0, 59).trimEnd() + '…' : line;
}

export type GeminiPart = { text: string } | { inline_data: { mime_type: string; data: string } };

/** The turns sent to Gemini. `files` holds the stored data of the attachments, by id. */
export function toContents(messages: TutorMessage[], files: Map<string, { mimeType: string; data: string }>) {
  const recent = messages.slice(-HISTORY_LIMIT);
  const wanted = new Set(recentFileIds(messages));
  const contents = recent.map((m) => {
    const parts: GeminiPart[] = [];
    for (const a of m.attachments ?? []) {
      const file = wanted.has(a.id) ? files.get(a.id) : undefined;
      parts.push(file ? { inline_data: { mime_type: file.mimeType, data: file.data } } : { text: `[Tệp đã gửi trước đó: ${a.name}]` });
    }
    if (m.text.trim()) parts.push({ text: m.text.trim() });
    if (!parts.length) parts.push({ text: '...' });
    return { role: m.role, parts };
  });
  // the model's side must follow a learner's turn
  while (contents.length && contents[0].role === 'model') contents.shift();
  return contents;
}

/** The newest files of the part of the chat the model sees: the only ones worth loading. */
export function recentFileIds(messages: TutorMessage[]): string[] {
  return messages.slice(-HISTORY_LIMIT).flatMap((m) => (m.attachments ?? []).map((a) => a.id)).slice(-HISTORY_FILES);
}
