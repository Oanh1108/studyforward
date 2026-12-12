"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { courseVideosApi } from '@/lib/courseVideosApi';

/** The server's id for "every account". */
const EVERYONE = 0;

/**
 * Who may watch a playlist, edited in the add-video form and saved together with the video.
 * Access belongs to the playlist (every video with the same test name or topic), so it is loaded for the name typed
 * and written once the video itself is saved (a brand-new playlist does not exist before that).
 */
export function useAccessDraft(testName: string) {
  const name = testName.trim();
  const [baseline, setBaseline] = useState<{ isPublic: boolean; userIds: number[] }>({ isPublic: false, userIds: [] });
  const [isPublic, setPublic] = useState(false);
  const [userIds, setUserIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const empty = { isPublic: false, userIds: [] as number[] };
    const timer = setTimeout(() => {
      if (!name) {
        setBaseline(empty);
        setPublic(false);
        setUserIds(new Set());
        return;
      }
      setLoading(true);
      setLoadFailed(false);
      courseVideosApi.playlistAccess(name).then(
        (res) => {
          if (!alive) return;
          setBaseline(res);
          setPublic(res.isPublic);
          setUserIds(new Set(res.userIds));
        },
        () => alive && setLoadFailed(true),
      ).finally(() => alive && setLoading(false));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [name]);

  const toggleUser = useCallback((id: number, allowed: boolean) => {
    setUserIds((now) => {
      const next = new Set(now);
      if (allowed) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  // what the form last showed, for apply() to read after an await
  const latest = useRef({ isPublic, userIds, baseline, loadFailed });
  useEffect(() => {
    latest.current = { isPublic, userIds, baseline, loadFailed };
  });

  /** Writes what changed to the server. Nothing is sent when the current access could not be read, so nothing is overwritten blindly. */
  const apply = useCallback(async (playlist: string) => {
    const { isPublic: pub, userIds: ids, baseline: was, loadFailed: failed } = latest.current;
    if (failed || !playlist) return;
    const calls: Promise<unknown>[] = [];
    if (pub !== was.isPublic) calls.push(courseVideosApi.setPlaylistAccess(playlist, EVERYONE, pub));
    const before = new Set(was.userIds);
    for (const id of ids) if (!before.has(id)) calls.push(courseVideosApi.setPlaylistAccess(playlist, id, true));
    for (const id of before) if (!ids.has(id)) calls.push(courseVideosApi.setPlaylistAccess(playlist, id, false));
    await Promise.all(calls);
  }, []);

  return { isPublic, setPublic, userIds, toggleUser, loading, loadFailed, apply, playlist: name };
}

export type AccessDraft = ReturnType<typeof useAccessDraft>;
