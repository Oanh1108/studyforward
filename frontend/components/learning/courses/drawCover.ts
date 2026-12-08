import { COVER_COLORS } from '@/lib/courses/videos';

/** Draws a 1280×720 cover from the video's test, part and title, as a small JPEG file ready to upload. */
export async function drawCover({ title, testName, part }: { title: string; testName: string; part: string }, color: number): Promise<File> {
  const { from, to, ink } = COVER_COLORS[color] ?? COVER_COLORS[0];
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt này không vẽ được ảnh bìa.');
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily;
  const font = (size: number, weight = 800) => `${weight} ${size}px ${family}`;

  const background = ctx.createLinearGradient(0, 0, 1280, 720);
  background.addColorStop(0, from);
  background.addColorStop(1, to);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (const [x, y, r] of [[1130, 90, 260], [1220, 640, 170]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = font(44, 700);
  ctx.fillText(testName || 'TOEIC', 90, 140, 1100);

  ctx.font = font(52);
  const badge = ctx.measureText(part).width + 64;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(90, 185, badge, 92, 24);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText(part, 122, 249);

  // the title, wrapped to at most three lines
  ctx.fillStyle = '#ffffff';
  ctx.font = font(92);
  const lines: string[] = [];
  for (const word of title.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= 1100) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length > 3) lines.splice(2, lines.length - 2, `${lines[2]}…`);
  lines.forEach((line, i) => ctx.fillText(line, 90, 420 + i * 110, 1100));

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = font(34, 700);
  ctx.fillText('StudyForward', 90, 670);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  if (!blob) throw new Error('Không tạo được ảnh bìa.');
  return new File([blob], 'bia.jpg', { type: 'image/jpeg' });
}
