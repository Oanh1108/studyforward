import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Tldraw, getSnapshot, toRichText, createShapeId, type Editor, type TLAssetStore, type TLShapePartial } from '@tldraw/tldraw';
import '@tldraw/tldraw/tldraw.css';
import { BoardApiError, studyBoardsApi } from '@/lib/studyBoardsApi';
import { STARTER_SHAPES, isTemplateKey, templateStorageKey } from '@/lib/studyBoardTemplates';
import { ArrowLeft, Save, CheckCircle2, AlertCircle, LayoutGrid, RefreshCw, X } from 'lucide-react';
import { BoardExportMenu } from './BoardExportMenu';
import { AddFileButton } from './AddFileButton';
import { BOARD_IMAGE_TYPES, MAX_PICKED_IMAGE_BYTES, keepImagesOnServer, uploadBoardImage } from './boardImages';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict';
const SAVE_DELAY_MS = 2000;
/** A video would stay in this browser only, so none is taken. */
const NO_VIDEOS: string[] = [];

/** What the drawing keeps on the server: the document (shapes, pages), not the camera or the selection. */
const documentOf = (editor: Editor) => getSnapshot(editor.store).document;

/** Puts a template's starter content on an empty board. */
function seedTemplate(editor: Editor, key: keyof typeof STARTER_SHAPES) {
  const shapes: TLShapePartial[] = STARTER_SHAPES[key].map((s) => {
    const id = createShapeId();
    if (s.kind === 'box') return { id, type: 'geo', x: s.x, y: s.y, props: { geo: 'rectangle', w: s.w, h: s.h, color: s.color, richText: toRichText(s.text), size: 'm' } } as TLShapePartial;
    if (s.kind === 'text') return { id, type: 'text', x: s.x, y: s.y, props: { color: s.color, richText: toRichText(s.text) } } as TLShapePartial;
    if (s.kind === 'note') return { id, type: 'note', x: s.x, y: s.y, props: { color: s.color, richText: toRichText(s.text) } } as TLShapePartial;
    return { id, type: 'arrow', x: s.x, y: s.y, props: { color: s.color, start: { x: 0, y: 0 }, end: { x: s.dx, y: s.dy } } } as TLShapePartial;
  });
  editor.createShapes(shapes);
  editor.zoomToFit({ animation: { duration: 0 } });
}

/** The board covers the whole window. Inside the page it would sit under the side bar and its back button could not be clicked. */
const fullScreen = (node: ReactNode) => createPortal(node, document.body);

export function StudyBoardCanvasView({ boardId, onBack }: { boardId: string; onBack: () => void }) {
  const [boardData, setBoardData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<'gone' | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [savingStatus, setSavingStatus] = useState<SaveStatus>('idle');
  const [boardName, setBoardName] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [isGrid, setIsGrid] = useState(false);

  const [imageNote, setImageNote] = useState<string | null>(null);
  // pictures go to the server, not into this browser, so the board looks the same on every device
  const assets = useMemo<Partial<TLAssetStore>>(
    () => ({
      upload: async (_asset, file) => {
        setImageNote(null);
        try {
          return { src: await uploadBoardImage(boardId, file) };
        } catch (err) {
          setImageNote('Không tải được ảnh lên máy chủ. Hãy chèn lại.');
          throw err;
        }
      },
    }),
    [boardId],
  );

  const editorRef = useRef<Editor | null>(null);
  const versionRef = useRef(0);
  const dirtyRef = useRef(false);
  const inflightRef = useRef<Promise<boolean> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);
    studyBoardsApi
      .getBoard(boardId)
      .then((res) => {
        if (!active) return;
        versionRef.current = res.version;
        setBoardData(res.data || {});
        setBoardName(res.name);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        // 404 (deleted) and 400 (not a board id at all) will never come back; anything else may
        setLoadError(err instanceof BoardApiError && (err.status === 404 || err.status === 400) ? 'gone' : 'failed');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boardId, attempt]);

  /** Sends the drawing now if it changed. Resolves true when nothing is left unsaved. Never overlaps itself. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    while (inflightRef.current) await inflightRef.current;
    const current = editorRef.current;
    if (!dirtyRef.current || !current) return true;
    dirtyRef.current = false;
    setSavingStatus('saving');
    const run = (async () => {
      try {
        const saved = await studyBoardsApi.updateBoardData(boardId, documentOf(current), versionRef.current);
        versionRef.current = saved.version;
        setSavingStatus(dirtyRef.current ? 'saving' : 'saved');
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        idleTimerRef.current = setTimeout(() => setSavingStatus((s) => (s === 'saved' ? 'idle' : s)), 2000);
        return true;
      } catch (err) {
        dirtyRef.current = true; // still unsaved
        setSavingStatus(err instanceof BoardApiError && err.status === 409 ? 'conflict' : 'error');
        return false;
      } finally {
        inflightRef.current = null;
      }
    })();
    inflightRef.current = run;
    return run;
  }, [boardId]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [flush]);

  // leaving the page: save what is pending, and warn while something is still unsaved
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current || inflightRef.current) {
        void flush();
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      void flush();
    };
  }, [flush]);

  const handleBack = async () => {
    const saved = await flush();
    if (!saved && !window.confirm('Chưa lưu được thay đổi mới nhất lên máy chủ. Rời đi bây giờ có thể mất phần vừa vẽ. Vẫn rời đi?')) return;
    onBack();
  };

  /** After a conflict: drop what this tab has and take the version saved elsewhere. */
  const reloadFromServer = async () => {
    try {
      const fresh = await studyBoardsApi.getBoard(boardId);
      versionRef.current = fresh.version;
      dirtyRef.current = false;
      if (editorRef.current && fresh.data && Object.keys(fresh.data).length > 0) {
        editorRef.current.loadSnapshot({ document: fresh.data as never });
      }
      setSavingStatus('idle');
    } catch {
      setSavingStatus('error');
    }
  };

  const toggleGrid = () => {
    if (!editor) return;
    const next = !isGrid;
    editor.updateInstanceState({ isGridMode: next });
    setIsGrid(next);
  };

  if (loading) {
    return fullScreen(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg-main)]">
        <div role="status" aria-label="Đang tải bảng" className="w-8 h-8 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (loadError) {
    return fullScreen(
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--bg-main)] p-6">
        <div role="alert" className="w-full max-w-sm space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6 text-center">
          <h2 className="text-lg font-black text-[var(--text-primary)]">{loadError === 'gone' ? 'Bảng này không còn nữa' : 'Không mở được bảng'}</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {loadError === 'gone' ? 'Bảng đã bị xóa hoặc không thuộc về bạn.' : 'Kết nối tới máy chủ đang gặp sự cố. Bản vẽ của bạn vẫn an toàn.'}
          </p>
          <div className="flex justify-center gap-2.5">
            {loadError === 'failed' && (
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại
              </button>
            )}
            <button type="button" onClick={onBack} className="cursor-pointer rounded-xl px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]">
              Về danh sách bảng
            </button>
          </div>
        </div>
      </div>
    );
  }

  return fullScreen(
    <div className="fixed inset-0 z-[100] bg-[var(--bg-main)] flex flex-col">
      <div className="h-14 border-b border-[var(--border)] bg-[var(--bg-card)] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void handleBack()} aria-label="Quay lại danh sách bảng" className="p-2 hover:bg-[var(--bg-subtle)] rounded-xl text-[var(--text-secondary)] cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="font-bold text-[var(--text-primary)]">{boardName}</div>
        </div>
        <div className="flex items-center gap-4 text-sm font-medium">
          <button
            type="button"
            onClick={toggleGrid}
            title="Bật/Tắt nền kẻ ô vuông"
            aria-label="Bật hoặc tắt nền kẻ ô vuông"
            className={`p-2 rounded-xl transition-all flex items-center gap-2 cursor-pointer ${isGrid ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-400' : 'hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>

          <AddFileButton editor={editor} boardId={boardId} onNote={setImageNote} />

          <BoardExportMenu editor={editor} name={boardName} />

          <div className="w-px h-6 bg-[var(--border)] mx-1"></div>

          <div role="status" aria-live="polite" data-testid="save-status" className="flex items-center">
            {savingStatus === 'saving' && <span className="flex items-center gap-1.5 text-amber-500"><Save className="w-4 h-4 animate-pulse" /> Đang lưu...</span>}
            {savingStatus === 'saved' && <span className="flex items-center gap-1.5 text-emerald-500"><CheckCircle2 className="w-4 h-4" /> Đã lưu</span>}
            {savingStatus === 'error' && (
              <span className="flex items-center gap-2 text-rose-500">
                <AlertCircle className="w-4 h-4" /> Lỗi lưu!
                <button type="button" onClick={() => void flush()} className="cursor-pointer rounded-lg px-2 py-0.5 font-bold underline hover:bg-[var(--bg-subtle)]">Lưu lại</button>
              </span>
            )}
            {savingStatus === 'conflict' && (
              <span className="flex items-center gap-2 text-rose-500">
                <AlertCircle className="w-4 h-4" /> Bảng đã được lưu ở nơi khác
                <button type="button" onClick={() => void reloadFromServer()} className="cursor-pointer rounded-lg px-2 py-0.5 font-bold underline hover:bg-[var(--bg-subtle)]">Tải bản mới</button>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 relative">
        {imageNote && (
          <div role="alert" className="absolute left-1/2 top-14 z-[1000] flex w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 items-start gap-2 rounded-xl border border-rose-500/30 bg-[var(--bg-card)] p-3 text-sm font-bold text-rose-500 shadow-lg">
            <span className="flex-1">{imageNote}</span>
            <button type="button" onClick={() => setImageNote(null)} aria-label="Đóng thông báo" className="cursor-pointer rounded-lg p-0.5 hover:bg-rose-500/10">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
        <Tldraw
          persistenceKey={`studyboard-${boardId}`}
          assets={assets as TLAssetStore}
          acceptedImageMimeTypes={BOARD_IMAGE_TYPES}
          acceptedVideoMimeTypes={NO_VIDEOS}
          maxAssetSize={MAX_PICKED_IMAGE_BYTES}
          onMount={(mounted) => {
            editorRef.current = mounted;
            setEditor(mounted);
            setIsGrid(mounted.getInstanceState().isGridMode);
            const onServer = boardData && Object.keys(boardData).length > 0;
            if (onServer) {
              // the server's copy is the one every device shares
              mounted.loadSnapshot({ document: boardData as never });
            } else if (mounted.getCurrentPageShapeIds().size > 0) {
              // drawn before drawings were saved to the server: send the local copy up once
              scheduleSave();
            } else {
              // a new board made from a template: fill it once, then forget the choice
              const key = sessionStorage.getItem(templateStorageKey(boardId));
              sessionStorage.removeItem(templateStorageKey(boardId));
              if (isTemplateKey(key)) {
                seedTemplate(mounted, key);
                scheduleSave();
              }
            }
            // only the user's own changes to the drawing count: moving the camera or selecting is not a reason to save
            const stop = mounted.store.listen(scheduleSave, { source: 'user', scope: 'document' });
            // after the listener, so the new addresses are saved like any other change
            void keepImagesOnServer(mounted, boardId).then(({ missing, failed }) => {
              if (failed) setImageNote(`${failed} ảnh chưa lưu được lên máy chủ. Mở lại bảng để thử lại.`);
              else if (missing) setImageNote(`${missing} ảnh đang nằm ở máy đã chèn. Mở bảng trên máy đó để lưu lên.`);
            });
            return stop; // editorRef stays: the pending save on leaving still needs the store
          }}
        />
      </div>
    </div>
  );
}
