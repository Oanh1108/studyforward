/**
 * The learner's camera while they study: a small still every few seconds, never a video, never stored. It lives outside
 * React so it keeps going from page to page, and it goes off by itself the moment the timer stops or pauses.
 */
import { focusApi } from '../focusApi.ts';
import type { Blur } from './blur.ts';
import { currentOwner } from '../dictation/owner.ts';
import { RUN_EVENT } from './presence.ts';
import { isFinished, isPaused, loadRun } from './timer.ts';

const SHOT_MS = 2000;
const WIDTH = 640;
const HEIGHT = 480;
const CONSENT_KEY = 'focus:camera-ok:v1:';
const BLUR_KEY = 'focus:camera-blur:v1:';
const BLUR_FAILED = 'Không làm mờ được nền nên camera đã tắt.';

export interface CameraState {
  on: boolean;
  /** The live camera, for the learner's own view only; it is never sent. */
  stream: MediaStream | null;
  /** How many large self-views are on screen. */
  selfViews: number;
  /** The last picture the server accepted: exactly what the others see. */
  frame: string | null;
  error: string | null;
  /** Set when the camera stopped because the background could not be blurred. */
  blurFailed: boolean;
}

const OFF: CameraState = { on: false, stream: null, selfViews: 0, frame: null, error: null, blurFailed: false };
let state: CameraState = OFF;
const listeners = new Set<() => void>();
const set = (change: Partial<CameraState>) => {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
};

export const cameraStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  get: () => state,
  server: () => OFF,
  /** A large self-view appeared; call what this returns when it goes. */
  showingSelf() {
    set({ selfViews: state.selfViews + 1 });
    return () => set({ selfViews: Math.max(0, state.selfViews - 1) });
  },
};

const owner = () => currentOwner(window.localStorage, window.sessionStorage);
/** Whether there is a run going for the camera to accompany. */
const studying = () => {
  const run = loadRun(window.localStorage, owner());
  return Boolean(run && !isPaused(run) && !isFinished(run, Date.now()));
};

export function hasConsented(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY + owner()) === '1';
  } catch {
    return false;
  }
}

export function rememberConsent(): void {
  try {
    window.localStorage.setItem(CONSENT_KEY + owner(), '1');
  } catch {
    /* asked again next time */
  }
}

/** Blurring is the choice until the learner says otherwise: a room behind them says where they are. */
export function wantsBlur(): boolean {
  try {
    return window.localStorage.getItem(BLUR_KEY + owner()) !== '0';
  } catch {
    return true;
  }
}

/** Remembers the choice and, if the camera is on, opens it again that way. */
export function setBlur(on: boolean): void {
  try {
    window.localStorage.setItem(BLUR_KEY + owner(), on ? '1' : '0');
  } catch {
    /* only for this time, then */
  }
  const wasOn = state.on;
  stopCamera();
  if (wasOn) void startCamera();
  else listeners.forEach((l) => l());
}

let blur: Blur | null = null;
let stream: MediaStream | null = null;
let timers: ReturnType<typeof setInterval>[] = [];
// a camera turned off while the browser was still asking for permission must stay off
let session = 0;

const onRunChange = () => {
  if (!studying()) stopCamera();
};

export function stopCamera(error: string | null = null): void {
  const wasOn = state.on;
  session++;
  timers.forEach(clearInterval);
  timers = [];
  blur?.close();
  blur = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  window.removeEventListener(RUN_EVENT, onRunChange);
  set({ on: false, stream: null, frame: null, error, blurFailed: error === BLUR_FAILED });
  if (wasOn) void focusApi.cameraOff();
}

export async function startCamera(): Promise<void> {
  if (state.on) return;
  if (!studying()) return set({ error: 'Hãy bắt đầu đồng hồ trước khi bật camera.' });
  if (!navigator.mediaDevices?.getUserMedia) return set({ error: 'Trình duyệt chỉ cho mở camera trên localhost hoặc trang https.' });
  const mine = ++session;
  set({ on: true, frame: null, error: null, blurFailed: false });
  try {
    const opened = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
    if (mine !== session) return opened.getTracks().forEach((t) => t.stop());
    stream = opened;
    opened.getVideoTracks()[0]?.addEventListener('ended', () => stopCamera('Camera đã bị ngắt.'));
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = opened;
    await video.play();
    if (mine !== session) return;

    if (wantsBlur()) {
      // all or nothing: if the background cannot be blurred, not one sharp picture leaves this computer
      try {
        const { createBlur } = await import('./blur.ts');
        const made = await createBlur(video, WIDTH, HEIGHT, () => stopCamera(BLUR_FAILED));
        if (mine !== session) return made.close();
        blur = made;
      } catch {
        if (mine === session) stopCamera(BLUR_FAILED);
        return;
      }
      set({ stream: blur.canvas.captureStream(15) });
    } else {
      set({ stream: opened });
    }

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    // a slow line must not pile up one upload on top of another
    let sending = false;
    const shoot = async () => {
      if (sending || mine !== session || !video.videoWidth) return;
      sending = true;
      const pen = canvas.getContext('2d');
      if (blur) {
        try {
          blur.draw();
        } catch {
          return stopCamera(BLUR_FAILED);
        }
        pen?.drawImage(blur.canvas, 0, 0);
      } else {
        // fill the 4:3 frame, cutting off what does not fit
        const scale = Math.max(WIDTH / video.videoWidth, HEIGHT / video.videoHeight);
        const w = video.videoWidth * scale;
        const h = video.videoHeight * scale;
        if (pen) pen.imageSmoothingQuality = 'high';
        pen?.drawImage(video, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      }
      const frame = canvas.toDataURL('image/jpeg', 0.82);
      const status = await focusApi.sendFrame(frame).catch(() => 0);
      sending = false;
      if (mine !== session) {
        // switched off while this one was on its way
        if (status === 201 && !state.on) void focusApi.cameraOff();
        return;
      }
      if (status === 403) stopCamera('Camera của bạn đã bị quản trị viên tắt.');
      // 409 means the room has not heard of this run yet; the next shot will do
      else if (status >= 200 && status < 300) set({ on: true, frame, error: null });
    };
    window.addEventListener(RUN_EVENT, onRunChange);
    timers = [setInterval(() => void shoot(), SHOT_MS), setInterval(onRunChange, 1000)];
    // the first one shortly after, once the camera has adjusted to the light
    setTimeout(() => void shoot(), 800);
  } catch (err) {
    if (mine !== session) return;
    const denied = err instanceof DOMException && err.name === 'NotAllowedError';
    stopCamera(denied ? 'Bạn chưa cho phép trình duyệt dùng camera.' : 'Không mở được camera.');
  }
}
