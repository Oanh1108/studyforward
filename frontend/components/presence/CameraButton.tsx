"use client";

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Camera, CameraOff, Contrast } from 'lucide-react';
import { cameraStore, hasConsented, rememberConsent, setBlur, startCamera, stopCamera, wantsBlur } from '@/lib/focus/camera';
import { useT } from '@/lib/i18n/useT';
import { focusRing, primaryButton, quietButton } from '../learning/dictation/PracticeParts';

export const useCamera = () => useSyncExternalStore(cameraStore.subscribe, cameraStore.get, cameraStore.server);

/** Blurs what is behind the learner, or shows it; round, to sit on a picture. */
export function BlurToggle({ className = '' }: { className?: string }) {
  useCamera();
  const on = wantsBlur();
  return (
    <button
      type="button"
      onClick={() => setBlur(!on)}
      aria-pressed={on}
      aria-label="Làm mờ nền"
      title={on ? 'Nền đang mờ · bấm để hiện rõ' : 'Làm mờ nền'}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white ${on ? 'bg-[var(--brand)]' : 'bg-black/60 hover:bg-black/80'} ${focusRing} ${className}`}
    >
      <Contrast className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** Turns the study camera on or off; the first time it says who will see the pictures before opening it. */
export function CameraButton({ className, iconOnly = false }: { className: string; iconOnly?: boolean }) {
  const t = useT();
  const { on } = useCamera();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAsking(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [asking]);

  const label = on ? t('Tắt camera') : t('Bật camera');

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        onClick={() => (on ? stopCamera() : hasConsented() ? void startCamera() : setAsking(true))}
      >
        {on ? <CameraOff className="h-4 w-4" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
        {!iconOnly && label}
      </button>
      {asking &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="camera-title" className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6 shadow-2xl">
              <h2 id="camera-title" className="flex items-center gap-3 text-base font-extrabold text-[var(--text-primary)]">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                </span>
                Bật camera khi học
              </h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
                <li>Mọi người đã đăng nhập đều xem được và có thể chụp lại.</li>
                <li>Ảnh cập nhật vài giây một lần, không lưu lại.</li>
                <li>Tự tắt khi bạn tạm dừng hoặc dừng.</li>
                <li>Nền phía sau được làm mờ sẵn, bạn có thể tắt.</li>
              </ul>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button type="button" autoFocus onClick={() => setAsking(false)} className={`${quietButton} !min-h-10`}>Không, để sau</button>
                <button
                  type="button"
                  onClick={() => {
                    setAsking(false);
                    rememberConsent();
                    void startCamera();
                  }}
                  className={`${primaryButton} ${focusRing} !min-h-10`}
                >
                  Bật camera
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
