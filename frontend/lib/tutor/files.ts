export interface OutgoingFile {
  name: string;
  mimeType: string;
  /** base64, without the data: prefix */
  data: string;
  /** For pictures: shown while the message is in this window. */
  preview?: string;
}

export const ACCEPTED_FILES = 'image/png,image/jpeg,image/webp,application/pdf,text/plain';
export const MAX_FILES = 3;
export const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 1600;

export const fileBytes = (f: OutgoingFile) => Math.floor((f.data.length * 3) / 4);

const asDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được tệp.'));
    reader.readAsDataURL(file);
  });

/** A file ready to send. Large pictures are made smaller first: a phone photo is many megabytes. */
export async function prepareFile(file: File): Promise<OutgoingFile> {
  if (!ACCEPTED_FILES.split(',').includes(file.type)) throw new Error(`“${file.name}”: chỉ nhận ảnh PNG, JPG, WEBP, tệp PDF hoặc tệp văn bản.`);
  let blob: Blob = file;
  let type = file.type;
  if (type.startsWith('image/')) {
    const picture = await createImageBitmap(file).catch(() => {
      throw new Error(`“${file.name}” không phải ảnh đọc được.`);
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    if (scale < 1 || file.size > 1024 * 1024) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(picture.width * scale);
      canvas.height = Math.round(picture.height * scale);
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#fff'; // JPEG has no transparency
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.85));
      type = blob.type || type;
    }
    picture.close();
  }
  const url = await asDataUrl(blob);
  return { name: file.name.slice(0, 200) || 'tệp', mimeType: type, data: url.slice(url.indexOf(',') + 1), ...(type.startsWith('image/') ? { preview: url } : {}) };
}
