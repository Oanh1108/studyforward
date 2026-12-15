/** Where the pieces of an added document go: blocks into pages, then pages onto the board. */

export interface Block {
  top: number;
  bottom: number;
}

export type FileKind = 'pdf' | 'docx' | 'doc' | 'image' | 'other';

export function fileKind(file: { name: string; type: string }): FileKind {
  const ext = file.name.toLowerCase().split('.').pop();
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'doc') return 'doc';
  if (/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return 'image';
  return 'other';
}

/** Groups blocks, in order, into pages no taller than `height`. A block taller than that gets a page to itself. */
export function paginate(blocks: Block[], height: number): number[][] {
  const pages: number[][] = [];
  let start = 0;
  blocks.forEach((block, i) => {
    const page = pages[pages.length - 1];
    if (page && block.bottom - start <= height) page.push(i);
    else {
      pages.push([i]);
      start = block.top;
    }
  });
  return pages;
}

/** Lays pages out left to right, `perRow` to a row, each row as tall as its tallest page. */
export function gridPositions(sizes: { w: number; h: number }[], perRow: number, gap: number): { x: number; y: number }[] {
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  return sizes.map((size, i) => {
    if (i > 0 && i % perRow === 0) {
      x = 0;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    const at = { x, y };
    x += size.w + gap;
    rowHeight = Math.max(rowHeight, size.h);
    return at;
  });
}
