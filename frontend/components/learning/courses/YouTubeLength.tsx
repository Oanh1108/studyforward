"use client";

import { extractYouTubeId } from '@/lib/youtubeUtils';
import { YouTubePlayer } from '../listening/YouTubePlayer';

/** Reads how long a pasted YouTube video is, with a player nobody sees. Without an answer the form saves as before. */
export function YouTubeLength({ value, onLength }: { value: string; onLength: (seconds: number) => void }) {
  const id = extractYouTubeId(value);
  if (!id) return null;
  return (
    <div aria-hidden="true" inert className="pointer-events-none !mt-0 h-0 w-px overflow-hidden opacity-0">
      <YouTubePlayer
        key={id}
        videoId={id}
        onReady={(player) => {
          const length = Math.round(player?.getDuration?.() ?? 0);
          if (length > 0) onLength(length);
        }}
        onError={() => {}}
      />
    </div>
  );
}
