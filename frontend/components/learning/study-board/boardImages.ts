import type { Editor, TLImageAsset } from '@tldraw/tldraw';
import { studyBoardsApi } from '@/lib/studyBoardsApi';

/** What the server accepts. SVG stays out: it can carry scripts. */
export const BOARD_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
/** The largest file tldraw takes in; big photos are shrunk below before they are sent. */
export const MAX_PICKED_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_SENT_BYTES = 5 * 1024 * 1024;
const SIDES = [2560, 1920, 1280];

/** A photo over the server's limit, made smaller. An animation cannot be redrawn without losing its frames. */
async function fitForUpload(blob: Blob): Promise<Blob> {
  if (blob.size <= MAX_SENT_BYTES || blob.type === 'image/gif') return blob;
  const picture = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  const type = blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  let out = blob;
  // a very detailed picture can still be too big at the first size
  for (const side of SIDES) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    out = await new Promise((resolve, reject) => canvas.toBlob((made) => (made ? resolve(made) : reject(new Error('Cannot resize the picture'))), type, 0.88));
    if (out.size <= MAX_SENT_BYTES) break;
  }
  picture.close();
  return out;
}

export async function uploadBoardImage(boardId: string, blob: Blob): Promise<string> {
  return studyBoardsApi.uploadImage(boardId, await fitForUpload(blob));
}

/** Kept for the visit, so opening a board again (or twice at once) does not send the same picture twice. */
const sent = new Map<string, Promise<string>>();

function sendOnce(boardId: string, asset: TLImageAsset, address: string): Promise<string> {
  const key = `${boardId}:${asset.id}`;
  let job = sent.get(key);
  if (!job) {
    job = fetch(address).then(async (res) => uploadBoardImage(boardId, await res.blob()));
    sent.set(key, job);
    job.catch(() => sent.delete(key)); // a failed one is tried again next time
  }
  return job;
}

/**
 * Sends up the pictures the drawing still carries itself: those kept only in this browser (`asset:`, added before
 * pictures went to the server) and those inside an imported file (`data:`). Says how many could not be sent.
 */
export async function keepImagesOnServer(editor: Editor, boardId: string): Promise<{ missing: number; failed: number }> {
  let missing = 0;
  let failed = 0;
  const local = editor.getAssets().filter(
    (a): a is TLImageAsset => a.type === 'image' && /^(asset|data):/.test(a.props.src ?? ''),
  );
  for (const asset of local) {
    try {
      const address = await editor.resolveAssetUrl(asset.id, { shouldResolveToOriginal: true });
      if (!address) {
        missing++; // added on another device, which still holds it
        continue;
      }
      const src = await sendOnce(boardId, asset, address);
      // not something the learner did, so undo must not bring the local copy back
      editor.run(() => editor.updateAssets([{ ...asset, props: { ...asset.props, src } }]), { history: 'ignore' });
    } catch (err) {
      console.warn('Could not send a board picture to the server:', err);
      failed++;
    }
  }
  return { missing, failed };
}
