/**
 * Blurs everything behind the person, in the browser: nothing is sent anywhere to do it. The engine comes from this site
 * (see scripts/copy-mediapipe.mjs); only the small model file is downloaded from Google's model store.
 */
const ENGINE = '/mediapipe';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const EVERY_MS = 80;

export interface Blur {
  /** The picture with the background blurred, redrawn as the camera moves. */
  canvas: HTMLCanvasElement;
  /** Draws the current moment; throws when it cannot, and then nothing from the camera may be shown to others. */
  draw: () => void;
  close: () => void;
}

const surface = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('no 2d canvas');
  return { canvas, pen };
};

export async function createBlur(video: HTMLVideoElement, width: number, height: number, onFail: () => void): Promise<Blur> {
  const out = surface(width, height);
  // without canvas filters the "blurred" picture would be the sharp one
  if (!('filter' in out.pen)) throw new Error('this browser cannot blur');

  const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
  const segmenter = await ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(ENGINE), {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
    runningMode: 'VIDEO',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });

  const frame = surface(width, height);
  const person = surface(width, height);
  let mask: ReturnType<typeof surface> | null = null;

  const draw = () => {
    // fill the frame, cutting off what does not fit
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const w = video.videoWidth * scale;
    const h = video.videoHeight * scale;
    frame.pen.drawImage(video, (width - w) / 2, (height - h) / 2, w, h);

    let found = false;
    segmenter.segmentForVideo(frame.canvas, performance.now(), (result) => {
      const sure = result.confidenceMasks?.[0];
      if (!sure) return;
      if (!mask || mask.canvas.width !== sure.width || mask.canvas.height !== sure.height) mask = surface(sure.width, sure.height);
      const values = sure.getAsFloat32Array();
      const pixels = mask.pen.createImageData(sure.width, sure.height);
      // how sure the model is that a point is the person becomes how solid it is
      for (let i = 0; i < values.length; i++) pixels.data[i * 4 + 3] = Math.round(values[i] * 255);
      mask.pen.putImageData(pixels, 0, 0);
      found = true;
    });
    if (!found || !mask) throw new Error('no mask');

    out.pen.filter = 'blur(16px)';
    // a little larger than the frame, so the blur does not fade out at the edges
    out.pen.drawImage(frame.canvas, -32, -24, width + 64, height + 48);
    out.pen.filter = 'none';

    person.pen.globalCompositeOperation = 'copy';
    person.pen.drawImage(frame.canvas, 0, 0);
    person.pen.globalCompositeOperation = 'destination-in';
    person.pen.drawImage((mask as ReturnType<typeof surface>).canvas, 0, 0, width, height);
    out.pen.drawImage(person.canvas, 0, 0);
  };

  draw();
  const timer = setInterval(() => {
    try {
      draw();
    } catch {
      clearInterval(timer);
      onFail();
    }
  }, EVERY_MS);

  return {
    canvas: out.canvas,
    draw,
    close: () => {
      clearInterval(timer);
      segmenter.close();
    },
  };
}
