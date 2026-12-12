/** Starter content for the drawing boards. Plain data: the board turns it into tldraw shapes the first time it opens. */
export type StarterShape =
  | { kind: 'box'; x: number; y: number; w: number; h: number; text: string; color: string }
  | { kind: 'text'; x: number; y: number; text: string; color: string }
  | { kind: 'note'; x: number; y: number; text: string; color: string }
  | { kind: 'arrow'; x: number; y: number; dx: number; dy: number; color: string };

export type TemplateKey = 'mindmap' | 'handwriting' | 'grammar' | 'blank';

const HINT = 'Nhấp đúp vào ô để sửa chữ, kéo để di chuyển';

export const STARTER_SHAPES: Record<TemplateKey, StarterShape[]> = {
  mindmap: [
    { kind: 'text', x: 0, y: -70, text: HINT, color: 'grey' },
    { kind: 'box', x: 300, y: 160, w: 220, h: 90, text: 'Chủ đề', color: 'violet' },
    { kind: 'box', x: 0, y: 0, w: 220, h: 80, text: 'Nhóm từ 1', color: 'blue' },
    { kind: 'box', x: 600, y: 0, w: 220, h: 80, text: 'Nhóm từ 2', color: 'green' },
    { kind: 'box', x: 0, y: 340, w: 220, h: 80, text: 'Đồng nghĩa', color: 'orange' },
    { kind: 'box', x: 600, y: 340, w: 220, h: 80, text: 'Trái nghĩa', color: 'red' },
    { kind: 'arrow', x: 300, y: 190, dx: -80, dy: -110, color: 'grey' },
    { kind: 'arrow', x: 520, y: 190, dx: 80, dy: -110, color: 'grey' },
    { kind: 'arrow', x: 300, y: 225, dx: -80, dy: 155, color: 'grey' },
    { kind: 'arrow', x: 520, y: 225, dx: 80, dy: 155, color: 'grey' },
  ],
  handwriting: [
    { kind: 'text', x: 0, y: -70, text: 'Chọn bút (phím P) và viết vào từng dòng', color: 'grey' },
    ...[0, 1, 2, 3].map((i): StarterShape => ({ kind: 'box', x: 0, y: i * 130, w: 760, h: 110, text: i === 0 ? 'Viết mẫu ở đây' : `Dòng ${i + 1}`, color: 'grey' })),
  ],
  grammar: [
    { kind: 'text', x: 0, y: -70, text: 'Điền công thức và ví dụ cho từng thì', color: 'grey' },
    { kind: 'arrow', x: 0, y: 40, dx: 900, dy: 0, color: 'black' },
    { kind: 'box', x: 0, y: 90, w: 260, h: 80, text: 'Quá khứ', color: 'blue' },
    { kind: 'box', x: 320, y: 90, w: 260, h: 80, text: 'Hiện tại', color: 'green' },
    { kind: 'box', x: 640, y: 90, w: 260, h: 80, text: 'Tương lai', color: 'orange' },
    { kind: 'note', x: 20, y: 220, text: 'S + V2/ed\nVí dụ:', color: 'light-blue' },
    { kind: 'note', x: 340, y: 220, text: 'S + V(s/es)\nVí dụ:', color: 'light-green' },
    { kind: 'note', x: 660, y: 220, text: 'S + will + V\nVí dụ:', color: 'yellow' },
  ],
  blank: [
    { kind: 'note', x: 0, y: 0, text: 'Ghi chú đầu tiên của bạn', color: 'yellow' },
    { kind: 'text', x: 260, y: 20, text: HINT, color: 'grey' },
  ],
};

export function isTemplateKey(v: unknown): v is TemplateKey {
  return typeof v === 'string' && v in STARTER_SHAPES;
}

/** Where the manager leaves the choice for the board to pick up the first time it opens. */
export const templateStorageKey = (boardId: string) => `boardTemplate:${boardId}`;
