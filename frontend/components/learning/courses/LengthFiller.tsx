"use client";

import { useEffect, useState } from 'react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import type { CourseVideo } from '@/lib/courses/videos';
import { YouTubeLength } from './YouTubeLength';

/** A video that has not answered by now is left for next time, so it cannot hold up the ones behind it. */
const WAIT_MS = 15_000;

/**
 * Fills in the lengths the server does not have yet, one video at a time with a player nobody sees. Only an admin's
 * reading is kept (everyone is shown it), so this is mounted for admins alone.
 */
export function LengthFiller({ videos, onLength }: { videos: CourseVideo[]; onLength: (id: number, seconds: number) => void }) {
  const [skipped, setSkipped] = useState<number[]>([]);
  const next = videos.find((v) => !v.durationSeconds && (v.youtubeId || v.fileUrl) && !skipped.includes(v.id));
  const id = next?.id;

  useEffect(() => {
    if (id === undefined) return;
    const timer = window.setTimeout(() => setSkipped((s) => [...s, id]), WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [id]);

  if (!next) return null;
  const read = (seconds: number) => {
    setSkipped((s) => [...s, next.id]);
    // position 0 keeps no place in the video: only the length is written
    courseVideosApi.saveProgress(next.id, 0, seconds).then(() => onLength(next.id, seconds), () => {});
  };

  return next.youtubeId ? (
    <YouTubeLength key={next.id} value={`https://youtu.be/${next.youtubeId}`} onLength={read} />
  ) : (
    <video
      key={next.id}
      src={next.fileUrl!}
      preload="metadata"
      muted
      aria-hidden="true"
      className="hidden"
      onLoadedMetadata={(e) => {
        const seconds = Math.round(e.currentTarget.duration);
        if (Number.isFinite(seconds) && seconds > 0) read(seconds);
      }}
    />
  );
}
