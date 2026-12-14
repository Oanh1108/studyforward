import {
  createTLSchema,
  exportAs,
  getSnapshot,
  parseTldrawJsonFile,
  serializeTldrawJson,
  type Editor,
} from '@tldraw/tldraw';

export const BOARD_FILE_EXTENSION = '.tldr';
/** The server takes a board of up to 15 MB; this leaves room for the rest of the request. */
const MAX_DOCUMENT_BYTES = 14 * 1024 * 1024;

/** A file that cannot become a board, with a message meant for the learner. */
export class BoardFileError extends Error {}

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'bang-hoc';

/** Reads a `.tldr` file into the drawing the server keeps. Nothing is sent anywhere if it is not one. */
export async function readBoardFile(file: File): Promise<{ name: string; document: unknown }> {
  if (file.size > MAX_DOCUMENT_BYTES) throw new BoardFileError('File quá lớn. Mỗi bảng tối đa 14 MB.');
  const parsed = parseTldrawJsonFile({ json: await file.text(), schema: createTLSchema() });
  if (!parsed.ok) {
    throw new BoardFileError(
      parsed.error.type === 'fileFormatVersionTooNew'
        ? 'File này được tạo bằng phiên bản mới hơn nên chưa mở được.'
        : `Không đọc được file này. Hãy chọn file bảng ${BOARD_FILE_EXTENSION}.`,
    );
  }
  const name = file.name.replace(/\.tldr$/i, '').trim().slice(0, 255) || 'Bảng nhập từ file';
  return { name, document: getSnapshot(parsed.value).document };
}

/** Saves the whole board as a `.tldr` file that can be imported again, pictures included. */
export async function downloadBoardFile(editor: Editor, name: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([await serializeTldrawJson(editor)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName(name) + BOARD_FILE_EXTENSION;
  link.click();
  // some browsers read the address after the click returns
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Saves the current page as a picture. Resolves false when there is nothing on it. */
export async function downloadBoardImage(editor: Editor, name: string): Promise<boolean> {
  const ids = [...editor.getCurrentPageShapeIds()];
  if (ids.length === 0) return false;
  await exportAs(editor, ids, { format: 'png', name: safeName(name), background: true });
  return true;
}
