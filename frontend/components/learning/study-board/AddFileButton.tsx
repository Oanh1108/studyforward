import { useRef, useState, type ChangeEvent } from 'react';
import type { Editor } from '@tldraw/tldraw';
import { FilePlus2, Loader2 } from 'lucide-react';
import { BoardApiError } from '@/lib/studyBoardsApi';
import { BOARD_IMAGE_TYPES } from './boardImages';
import { MAX_DOCUMENT_BYTES, MAX_PAGES, addPictures, docxToPictures, pdfToPictures } from './boardDocuments';
import { fileKind } from './boardPages';

const ACCEPT = ['.pdf', '.docx', ...BOARD_IMAGE_TYPES].join(',');

/** Puts a PDF, a Word file or a picture on the board that is open. */
export function AddFileButton({ editor, boardId, onNote }: { editor: Editor | null; boardId: string; onNote: (note: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const add = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file can be picked again
    if (!file || !editor) return;
    onNote(null);
    const kind = fileKind(file);
    if (kind === 'doc') return onNote('Chưa đọc được Word kiểu cũ (.doc). Hãy lưu lại thành .docx.');
    if (kind === 'other') return onNote('Chỉ thêm được PDF, Word (.docx) và ảnh.');
    if (file.size > MAX_DOCUMENT_BYTES) return onNote('File quá lớn (tối đa 20 MB).');
    if (kind === 'image') {
      // the same road as the picture button below, which shrinks and uploads it
      await editor.putExternalContent({ type: 'files', files: [file], point: editor.getViewportPageBounds().center });
      return;
    }

    setProgress('Đang đọc file...');
    try {
      const { pictures, total } = await (kind === 'pdf' ? pdfToPictures(file) : docxToPictures(file));
      if (!pictures.length) return onNote('File không có nội dung để thêm.');
      setProgress(`Đang thêm 0/${pictures.length} trang`);
      await addPictures(editor, boardId, file.name.replace(/\.[^.]+$/, ''), pictures, (done) => setProgress(`Đang thêm ${done}/${pictures.length} trang`));
      if (total > MAX_PAGES) onNote(`File có ${total} trang, chỉ thêm ${MAX_PAGES} trang đầu.`);
    } catch (err) {
      console.warn('Could not add the file to the board:', err);
      const locked = err instanceof Error && err.name === 'PasswordException';
      const offline = err instanceof BoardApiError || err instanceof TypeError;
      if (locked) onNote('PDF này có mật khẩu nên không mở được.');
      else onNote(offline ? 'Không tải được lên máy chủ. Hãy thử lại sau ít phút.' : 'Không đọc được file này. Hãy kiểm tra file rồi thử lại.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <>
      <input ref={input} type="file" accept={ACCEPT} onChange={(e) => void add(e)} data-testid="board-add-file" className="hidden" />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={!editor || progress !== null}
        title="Thêm PDF, Word (.docx) hoặc ảnh vào bảng"
        aria-label="Thêm file"
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:cursor-wait disabled:opacity-60"
      >
        {progress ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FilePlus2 className="h-4 w-4" aria-hidden="true" />}
        <span role="status" className={progress ? '' : 'hidden sm:inline'}>{progress ?? 'Thêm file'}</span>
      </button>
    </>
  );
}
