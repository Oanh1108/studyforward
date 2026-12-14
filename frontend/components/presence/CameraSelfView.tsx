"use client";

import { useEffect, useRef, useState } from 'react';
import { cameraStore } from '@/lib/focus/camera';
import { BlurToggle, useCamera } from './CameraButton';

/** The learner's own camera, live and mirrored, the way people expect to see themselves. */
export function SelfVideo({ className = '' }: { className?: string }) {
  const { stream } = useCamera();
  const video = useRef<HTMLVideoElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.5 });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  // while it is in view the small floating box would only repeat it
  useEffect(() => (seen ? cameraStore.showingSelf() : undefined), [seen]);

  return <video ref={video} autoPlay muted playsInline aria-label="Camera của bạn" className={`aspect-[4/3] w-full -scale-x-100 object-cover ${className}`} />;
}

/** The large self-view over the timer screen. */
export function CameraSelfView({ className = '' }: { className?: string }) {
  const { on } = useCamera();
  if (!on) return null;
  return (
    <figure className={`w-36 overflow-hidden rounded-2xl border border-white/20 bg-black shadow-2xl sm:w-64 ${className}`}>
      <SelfVideo />
      <figcaption className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-bold text-white">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Camera đang phát
        </span>
        <BlurToggle />
      </figcaption>
    </figure>
  );
}
