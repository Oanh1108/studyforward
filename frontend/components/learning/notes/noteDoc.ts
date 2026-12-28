import type { StudyNote } from '@/lib/notesApi';
import { categoryOf, type NoteCategory } from '@/lib/notesFilter';

export type BlockKind = 'trap' | 'example' | 'tip';

export interface StructuredBlockItem {
  id: string;
  kind: BlockKind;
  text: string;
  /** Optional phonetic / translation / audio note for example blocks. */
  subtext?: string;
}

export interface NoteDoc {
  title: string;
  tags: string[];
  pinned: boolean;
  mastered: boolean;
  category?: NoteCategory;
  blocks: StructuredBlockItem[];
  body: string;
}

interface SerializedNotePayload extends NoteDoc {
  __sfNote: 1;
}

export const DRAWERS: { id: NoteCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả ghi chú' },
  { id: 'vocab', label: 'Từ vựng & Collocation' },
  { id: 'video', label: 'Video & Luyện nghe' },
  { id: 'lesson', label: 'Ngữ pháp & Bài học' },
  { id: 'general', label: 'Ghi chú chung' },
];

export interface QuickTemplate {
  id: string;
  label: string;
  category: NoteCategory;
  doc: Omit<NoteDoc, 'category'>;
}

export const QUICK_TEMPLATES: QuickTemplate[] = [
  {
    id: 'grammar-trap',
    label: 'Cấu trúc dễ nhầm',
    category: 'lesson',
    doc: {
      title: 'Cấu trúc ngữ pháp dễ nhầm',
      tags: ['grammar', 'toeic'],
      pinned: false,
      mastered: false,
      blocks: [
        { id: 'tpl-1', kind: 'trap', text: 'Phân biệt nhanh: ... vs ...' },
        { id: 'tpl-2', kind: 'example', text: 'Despite the heavy rain, the team arrived on time.' },
      ],
      body: '',
    },
  },
  {
    id: 'vocab-collocation',
    label: 'Từ vựng & Collocation',
    category: 'vocab',
    doc: {
      title: 'Cụm từ & Collocation mới',
      tags: ['vocab', 'collocation'],
      pinned: false,
      mastered: false,
      blocks: [
        { id: 'tpl-1', kind: 'example', text: 'take advantage of + N/V-ing (tận dụng)' },
        { id: 'tpl-2', kind: 'trap', text: 'Lưu ý giới từ đi kèm và ngữ cảnh trang trọng.' },
      ],
      body: '',
    },
  },
  {
    id: 'listening-mistake',
    label: 'Lỗi nghe hay sai',
    category: 'video',
    doc: {
      title: 'Lỗi nghe dễ bẫy',
      tags: ['listening', 'part2'],
      pinned: false,
      mastered: false,
      blocks: [
        { id: 'tpl-1', kind: 'trap', text: 'Bẫy lặp từ / từ đồng âm cần tránh' },
        { id: 'tpl-2', kind: 'tip', text: 'Nghe kỹ từ để hỏi (Who / Where / When) ở 2 giây đầu.' },
        { id: 'tpl-3', kind: 'example', text: 'Where did you put the quarterly report?' },
      ],
      body: '',
    },
  },
];

export function parseNoteDoc(note: Pick<StudyNote, 'content' | 'targetName' | 'targetType'>): NoteDoc {
  const raw = note.content ?? '';
  if (raw.startsWith('{') && raw.includes('"__sfNote":1')) {
    try {
      const parsed = JSON.parse(raw) as Partial<SerializedNotePayload>;
      if (parsed.__sfNote === 1) {
        return {
          title: typeof parsed.title === 'string' ? parsed.title : '',
          tags: Array.isArray(parsed.tags) ? parsed.tags.filter((t): t is string => typeof t === 'string') : [],
          pinned: Boolean(parsed.pinned),
          mastered: Boolean(parsed.mastered),
          category: parsed.category,
          blocks: Array.isArray(parsed.blocks)
            ? parsed.blocks.filter(
                (b): b is StructuredBlockItem =>
                  Boolean(b && typeof b.id === 'string' && typeof b.kind === 'string' && typeof b.text === 'string'),
              )
            : [],
          body: typeof parsed.body === 'string' ? parsed.body : '',
        };
      }
    } catch {
      // fall through to plain-text parsing
    }
  }

  const lines = raw.split('\n');
  const firstLine = lines[0]?.trim() ?? '';
  const fallbackTitle = note.targetName?.trim() || (firstLine.length <= 80 ? firstLine : `${firstLine.slice(0, 77)}...`) || 'Ghi chú chưa đặt tên';

  return {
    title: fallbackTitle,
    tags: [],
    pinned: false,
    mastered: false,
    blocks: [],
    body: raw,
  };
}

export function serializeNoteDoc(doc: NoteDoc): string {
  const payload: SerializedNotePayload = {
    __sfNote: 1,
    title: doc.title,
    tags: doc.tags,
    pinned: doc.pinned,
    mastered: doc.mastered,
    ...(doc.category ? { category: doc.category } : {}),
    blocks: doc.blocks,
    body: doc.body,
  };
  return JSON.stringify(payload);
}

export function categoryOfNote(note: Pick<StudyNote, 'content' | 'targetType' | 'targetName'>): NoteCategory {
  const doc = parseNoteDoc(note);
  return doc.category ?? categoryOf(note.targetType);
}

export function previewOfDoc(doc: NoteDoc): string {
  const fromBody = doc.body.replace(/\s+/g, ' ').trim();
  if (fromBody) return fromBody;
  const fromBlock = doc.blocks.find((b) => b.text.trim())?.text.replace(/\s+/g, ' ').trim();
  if (fromBlock) return fromBlock;
  return 'Chưa có nội dung...';
}

export function formatShortTime(iso: string, locale = 'vi-VN'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
}

export function speakEnglish(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const clean = text.trim();
  if (!clean) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'en-US';
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
  return true;
}
