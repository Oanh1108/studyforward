"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { YouTubePlayer, type YouTubePlayerInstance } from './YouTubePlayer';

/** A small player that says one sentence of a video and stops. */
export function ReplayClip({ videoId, start, end }: { videoId: string; start: number; end: number }) {
  const [player, setPlayer] = useState<YouTubePlayerInstance | null>(null);
  const [failed, setFailed] = useState(false);
  const handleReady = useCallback((ready: YouTubePlayerInstance | null) => setPlayer(ready), []);

  useEffect(() => {
    if (!player) return;
    player.seekTo(start, true);
    player.playVideo();
    let inside = false;
    const timer = setInterval(() => {
      const now = player.getCurrentTime();
      // right after the jump the player can still report the old time
      if (now >= start - 0.5 && now < end - 0.05) inside = true;
      else if (inside && now >= end - 0.05) {
        player.pauseVideo();
        clearInterval(timer);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [player, start, end]);

  if (failed) return <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">Không tải được video để nghe lại.</p>;
  return (
    <div className="aspect-video w-full max-w-[356px] overflow-hidden rounded-xl border border-[var(--border)] bg-black">
      <YouTubePlayer videoId={videoId} onReady={handleReady} onError={() => setFailed(true)} />
    </div>
  );
}
