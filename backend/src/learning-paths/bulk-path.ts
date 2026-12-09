import { BadRequestException } from '@nestjs/common';

export const ITEM_TYPES = ['youtube', 'vocab', 'dictation', 'shadowing', 'communication', 'lesson'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const MAX_SECTIONS = 30;
export const MAX_ITEMS_PER_SECTION = 60;
export const MAX_ITEMS_TOTAL = 300;
export const MAX_PATHS_PER_USER = 50;

export interface BulkPathInput {
  title: string;
  description?: string;
  goal?: string;
  expectedLevel?: string;
  sections: { title: string; items: { title: string; type: ItemType; referenceId?: string }[] }[];
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Only what a path needs is taken from the request; owner, privacy and ids are never read from it. */
export function sanitizeBulkPath(raw: unknown): BulkPathInput {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = text(body.title, 150);
  if (!title) throw new BadRequestException('Lộ trình cần có tên.');
  if (!Array.isArray(body.sections) || body.sections.length === 0) {
    throw new BadRequestException('Lộ trình cần ít nhất một chặng học.');
  }
  if (body.sections.length > MAX_SECTIONS) throw new BadRequestException(`Tối đa ${MAX_SECTIONS} chặng học.`);

  let total = 0;
  const sections = body.sections.map((s: unknown) => {
    const sec = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    const sectionTitle = text(sec.title, 150);
    if (!sectionTitle) throw new BadRequestException('Mỗi chặng học cần có tên.');
    const rawItems = Array.isArray(sec.items) ? sec.items : [];
    if (rawItems.length > MAX_ITEMS_PER_SECTION) {
      throw new BadRequestException(`Mỗi chặng tối đa ${MAX_ITEMS_PER_SECTION} bước.`);
    }
    const items = rawItems.map((i: unknown) => {
      const it = (i && typeof i === 'object' ? i : {}) as Record<string, unknown>;
      const itemTitle = text(it.title, 200);
      if (!itemTitle) throw new BadRequestException('Mỗi bước học cần có tên.');
      if (!ITEM_TYPES.includes(it.type as ItemType)) throw new BadRequestException('Loại bước học không hợp lệ.');
      const ref = text(it.referenceId, 500);
      const out: { title: string; type: ItemType; referenceId?: string } = { title: itemTitle, type: it.type as ItemType };
      // a web link, or for a course lesson the id of that lesson
      if (ref && (/^https?:\/\//i.test(ref) || (it.type === 'lesson' && /^[\w-]{1,50}$/.test(ref)))) out.referenceId = ref;
      return out;
    });
    total += items.length;
    return { title: sectionTitle, items };
  });
  if (total > MAX_ITEMS_TOTAL) throw new BadRequestException(`Tối đa ${MAX_ITEMS_TOTAL} bước học trong một lộ trình.`);

  return {
    title,
    description: text(body.description, 1000) || undefined,
    goal: text(body.goal, 100) || undefined,
    expectedLevel: text(body.expectedLevel, 50) || undefined,
    sections,
  };
}
