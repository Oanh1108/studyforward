"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { driveFileId, type CourseVideo } from '@/lib/courses/videos';
import { YouTubePlayer, type YouTubePlayerInstance } from '../listening/YouTubePlayer';

const SAVE_EVERY_SECONDS = 10;

export interface Progress {
  positionSeconds: number;
  durationSeconds: number | null;
  /** The server counted it as finished. */
  watched: boolean;
}

/**
 * Plays one lesson from where this account left it, and keeps that place up to date: every ten seconds of playing,
 * on pause, and on leaving. Give it `key={video.id}`.
 */
export function LessonPlayer({
  video,
  isAdmin,
  onProgress,
}: {
  video: CourseVideo;
  isAdmin: boolean;
  onProgress: (id: number, progress: Progress) => void;
}) {
  // fixed for this viewing, so saving the place does not move the player
  const [startAt] = useState(() => (video.watched ? 0 : (video.positionSeconds ?? 0)));
  const [blocked, setBlocked] = useState(false);
  const youtube = useRef<YouTubePlayerInstance | null>(null);
  const file = useRef<HTMLVideoElement>(null);
  const place = useRef({ position: 0, duration: null as number | null });
  const played = useRef(false);
  const sent = useRef(-1);
  // only an admin's player may set the length everyone sees
  const needsLength = useRef(isAdmin && !video.durationSeconds);
  const report = useRef(onProgress);
  useEffect(() => {
    report.current = onProgress;
  });

  const save = useCallback(
    (leaving = false) => {
      const { position, duration } = place.current;
      if (!played.current && !(needsLength.current && duration)) return;
      if (position === sent.current && !(needsLength.current && duration)) return;
      sent.current = position;
      if (duration) needsLength.current = false;
      courseVideosApi.saveProgress(video.id, position, duration, leaving).then(
        ({ watched }) => report.current(video.id, { positionSeconds: watched ? 0 : position, durationSeconds: duration, watched }),
        () => {
          sent.current = -1; // tried again at the next chance
        },
      );
    },
    [video.id],
  );

  const read = useCallback(() => {
    const seconds = youtube.current?.getCurrentTime?.() ?? file.current?.currentTime;
    const length = youtube.current?.getDuration?.() ?? file.current?.duration;
    if (typeof seconds === 'number' && played.current) place.current.position = Math.floor(seconds);
    if (typeof length === 'number' && Number.isFinite(length) && length > 0) place.current.duration = Math.round(length);
  }, []);

  useEffect(() => {
    let ticks = 0;
    const timer = window.setInterval(() => {
      read();
      const playing = youtube.current ? youtube.current.getPlayerState?.() === 1 : file.current ? !file.current.paused : false;
      if (playing) played.current = true;
      if (playing && ++ticks % SAVE_EVERY_SECONDS === 0) save();
      else if (needsLength.current && place.current.duration) save();
    }, 1000);
    const onHide = () => {
      read();
      save(true);
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onHide);
      // the last reading: the player may already be gone here
      save(true);
    };
  }, [read, save]);

  const playingChanged = (playing: boolean) => {
    if (playing) played.current = true;
    read();
    if (!playing) save();
  };

  if (video.youtubeId && blocked) {
    // the player script could not load: the plain embed still plays, without keeping the place
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
        title={video.title}
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="h-full w-full border-0"
      />
    );
  }

  if (video.youtubeId) {
    return (
      <YouTubePlayer
        videoId={video.youtubeId}
        startSeconds={startAt}
        captions
        host="https://www.youtube-nocookie.com"
        onReady={(player) => {
          youtube.current = player;
          if (player) read();
        }}
        onError={(code) => { if (code === 0) setBlocked(true); }}
        onPlayingChange={playingChanged}
        onEnded={() => {
          read();
          if (place.current.duration) place.current.position = place.current.duration;
          save();
        }}
      />
    );
  }

  // a Google Drive link is a web page, not a video file: Drive's own player shows it (it cannot keep the place)
  const drive = driveFileId(video.fileUrl);
  if (drive) {
    return (
      <iframe
        src={`https://drive.google.com/file/d/${drive}/preview`}
        title={video.title}
        allow="autoplay; fullscreen"
        allowFullScreen
        className="h-full w-full border-0"
      />
    );
  }

  return (
    <video
      ref={file}
      src={video.fileUrl!}
      poster={video.coverUrl || undefined}
      controls
      controlsList={isAdmin ? undefined : 'nodownload'}
      disablePictureInPicture={!isAdmin}
      onContextMenu={isAdmin ? undefined : (e) => e.preventDefault()}
      playsInline
      preload="metadata"
      onLoadedMetadata={(e) => {
        if (startAt > 0 && startAt < e.currentTarget.duration) e.currentTarget.currentTime = startAt;
        read();
      }}
      onPlay={() => playingChanged(true)}
      onPause={() => playingChanged(false)}
      onEnded={() => {
        read();
        if (place.current.duration) place.current.position = place.current.duration;
        save();
      }}
      className="h-full w-full"
    >
      Trình duyệt này không phát được video.
    </video>
  );
}
