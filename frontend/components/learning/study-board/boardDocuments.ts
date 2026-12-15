import { AssetRecordType, createShapeId, type Editor } from '@tldraw/tldraw';
import { uploadBoardImage } from './boardImages';
import { gridPositions, paginate } from './boardPages';

/** A PDF or Word file cannot live on a drawing as it is, so each of its pages is put there as a picture. */

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
export const MAX_PAGES = 30;
/** How wide a page sits on the board, and how many to a row. */
const SHOWN_WIDTH = 600;
const PER_ROW = 4;
const GAP = 32;

export interface Picture {
  blob: Blob;
  width: number;
  height: number;
}

export interface Pictures {
  pictures: Picture[];
  /** Pages in the file, which can be more than were taken. */
  total: number;
}

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((made) => (made ? resolve(made) : reject(new Error('Cannot draw the page'))), 'image/jpeg', 0.9));

let worker: Worker | null = null;

export async function pdfToPictures(file: Blob): Promise<Pictures> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  worker ??= new Worker(new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
  pdfjs.GlobalWorkerOptions.workerPort = worker;
  // the fonts and picture decoders are copied out of the library by scripts/copy-pdfjs.mjs
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
  });
  try {
    const doc = await task.promise;
    const pictures: Picture[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, 1400 / natural.width, 3000 / natural.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pictures.push({ blob: await toJpeg(canvas), width: canvas.width, height: canvas.height });
      page.cleanup();
    }
    return { pictures, total: doc.numPages };
  } finally {
    await task.destroy();
  }
}

const WIDTH = 800;
const PADDING = 56;
const PAGE_HEIGHT = 1130 - PADDING * 2;
const STYLE = `
.sfdoc{box-sizing:border-box;width:${WIDTH}px;padding:0 ${PADDING}px;background:#fff;color:#111;font:16px/1.55 'Segoe UI',Arial,sans-serif;text-align:left;overflow-wrap:break-word;display:flow-root}
.sfdoc *{box-sizing:border-box}
.sfdoc p{margin:0 0 10px}
.sfdoc h1{font-size:26px;line-height:1.3;margin:0 0 14px}
.sfdoc h2{font-size:21px;line-height:1.3;margin:0 0 12px}
.sfdoc h3,.sfdoc h4,.sfdoc h5,.sfdoc h6{font-size:18px;margin:0 0 10px}
.sfdoc ul{margin:0 0 6px;padding-left:28px;list-style:disc}
.sfdoc ol{margin:0 0 6px;padding-left:28px;list-style:decimal}
.sfdoc table{border-collapse:collapse;width:100%;margin:0 0 12px}
.sfdoc td,.sfdoc th{border:1px solid #888;padding:4px 8px;vertical-align:top}
.sfdoc td p,.sfdoc th p{margin:0}
.sfdoc img{max-width:100%;height:auto}
.sfdoc a{color:#1d4ed8}
`;

/** A long list is one element; cut into one list per item it can run over to the next page. */
function splitLists(root: HTMLElement) {
  for (const list of [...root.children]) {
    if (!/^(UL|OL)$/.test(list.tagName)) continue;
    [...list.children].forEach((item, i) => {
      const one = document.createElement(list.tagName);
      if (list.tagName === 'OL') one.setAttribute('start', String(i + 1));
      one.appendChild(item);
      root.insertBefore(one, list);
    });
    list.remove();
  }
}

/** The browser draws the page itself: the markup goes inside an SVG picture, and the picture onto a canvas. */
async function drawPage(nodes: Element[], contentHeight: number): Promise<Picture> {
  const height = Math.ceil(Math.max(contentHeight, PAGE_HEIGHT) + PADDING * 2);
  const page = document.createElement('div');
  page.className = 'sfdoc';
  page.style.height = `${height}px`;
  page.style.paddingTop = `${PADDING}px`;
  const style = document.createElement('style');
  style.textContent = STYLE;
  page.append(style, ...nodes.map((node) => node.cloneNode(true)));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(page)}</foreignObject></svg>`;
  const image = new Image();
  // a data: address, not a blob: one, or the canvas would refuse to give the picture back
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const scale = Math.min(1.75, 8000 / height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { blob: await toJpeg(canvas), width: canvas.width, height: canvas.height };
}

export async function docxToPictures(file: Blob): Promise<Pictures> {
  const mammoth = (await import('mammoth')).default;
  const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  // off screen but laid out, so that the height of every paragraph can be read
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden';
  const style = document.createElement('style');
  style.textContent = STYLE;
  // parsed apart from the page first: nothing in the file is loaded or run by being read
  const body = new DOMParser().parseFromString(value, 'text/html').body;
  const root = document.createElement('div');
  root.className = 'sfdoc';
  // only pictures carried inside the file; one pointing elsewhere would be fetched
  body.querySelectorAll('img').forEach((img) => { if (!img.src.startsWith('data:')) img.remove(); });
  root.append(...[...body.children].map((child) => document.adoptNode(child)));
  splitLists(root);
  host.append(style, root);
  document.body.appendChild(host);
  try {
    await Promise.all([...root.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined)));
    const nodes = [...root.children] as HTMLElement[];
    const blocks = nodes.map((node) => ({ top: node.offsetTop, bottom: node.offsetTop + node.offsetHeight }));
    const pages = paginate(blocks, PAGE_HEIGHT);
    const pictures: Picture[] = [];
    for (const page of pages.slice(0, MAX_PAGES)) {
      const contentHeight = blocks[page[page.length - 1]].bottom - blocks[page[0]].top;
      pictures.push(await drawPage(page.map((i) => nodes[i]), contentHeight));
    }
    return { pictures, total: pages.length };
  } finally {
    host.remove();
  }
}

/**
 * Sends every page to the server, then puts them on the board in one step (one undo takes them all off), beside what is
 * already there. A page that cannot be sent stops the whole file, so no half document is left behind.
 */
export async function addPictures(editor: Editor, boardId: string, name: string, pictures: Picture[], onSent: (done: number) => void) {
  const sources: string[] = [];
  for (const picture of pictures) {
    sources.push(await uploadBoardImage(boardId, picture.blob));
    onSent(sources.length);
  }
  const sizes = pictures.map((p) => ({ w: SHOWN_WIDTH, h: Math.round((SHOWN_WIDTH * p.height) / p.width) }));
  const places = gridPositions(sizes, PER_ROW, GAP);
  const used = editor.getCurrentPageBounds();
  const view = editor.getViewportPageBounds();
  const origin = used ? { x: used.maxX + 80, y: used.minY } : { x: view.center.x - SHOWN_WIDTH / 2, y: view.minY + 40 };
  const ids = pictures.map(() => createShapeId());
  const assetIds = pictures.map(() => AssetRecordType.createId());

  editor.markHistoryStoppingPoint('add-document');
  editor.run(() => {
    editor.createAssets(
      pictures.map((p, i) => ({
        id: assetIds[i],
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: { name: `${name} - ${i + 1}.jpg`, src: sources[i], w: p.width, h: p.height, mimeType: 'image/jpeg', isAnimated: false, fileSize: p.blob.size },
      })),
    );
    editor.createShapes(
      pictures.map((_, i) => ({
        id: ids[i],
        type: 'image',
        x: origin.x + places[i].x,
        y: origin.y + places[i].y,
        props: { assetId: assetIds[i], w: sizes[i].w, h: sizes[i].h },
      })),
    );
  });
  editor.setCurrentTool('select');
  editor.select(...ids);
  editor.zoomToSelection({ animation: { duration: 200 } });
}
