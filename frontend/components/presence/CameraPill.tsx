"use client";

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { setBlur, startCamera, stopCamera } from '@/lib/focus/camera';
import { useCamera } from './CameraButton';
import { focusRing, quietButton } from '../learning/dictation/PracticeParts';

/** Stays on every page while the camera is sending, showing what others see and the way to switch it off. */
export function CameraPill() {
  const { user } = useAuth();
  const { on, frame, error, selfViews, blurFailed } = useCamera();

  // never carry a camera over to another account, or past signing out
  useEffect(() => () => stopCamera(), [user?.id]);

  if ((!on && !error) || (on && selfViews > 0)) return null;
  return (
    <div role="status" className="fixed bottom-20 left-3 z-[90] flex max-w-[calc(100vw-6rem)] items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 pr-3 shadow-lg md:bottom-4 md:left-24">
      {on ? (
        <>
          {frame ? (
            <img src={frame} alt="Hình người khác đang thấy" className="h-12 w-16 rounded-lg object-cover" />
          ) : (
            <span className="h-12 w-16 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          )}
          <span className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <span aria-hidden="true" className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            {frame ? 'Camera đang phát' : 'Đang mở camera...'}
          </span>
          <button type="button" onClick={() => stopCamera()} className={`${quietButton} !min-h-8 !px-3 !text-xs`}>Tắt</button>
        </>
      ) : (
        <>
          <span className="px-1 text-xs font-semibold text-[var(--text-primary)]">{error}</span>
          {blurFailed && (
            <button
              type="button"
              onClick={() => {
                setBlur(false);
                void startCamera();
              }}
              className={`${quietButton} !min-h-8 !px-3 !text-xs`}
            >
              Bật không làm mờ
            </button>
          )}
          <button type="button" onClick={() => stopCamera()} aria-label="Đóng thông báo" className={`cursor-pointer rounded-full p-1 ${focusRing}`}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}
