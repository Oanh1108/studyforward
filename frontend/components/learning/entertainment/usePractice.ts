import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { currentOwner } from '@/lib/dictation/owner';
import { fromStored, joinStored, marksKey, readStored, toStored, withChanges, type StoredMarks } from '@/lib/entertainment/practice';
import { videoPracticeApi } from '@/lib/videoPracticeApi';
import type { Practice } from './LineList';

/** The browser's copy; `pending` while the server has not taken it. */
type Kept = StoredMarks & { pending?: boolean };
const SAVE_DELAY_MS = 600;

function readKept(key: string): Kept | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}

function keep(key: string, value: Kept) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the server still has them */
  }
}

/**
 * The line being read, with the scores, hard marks, gap-filling and quiz results of a video. They are kept with the account on the server, and in
 * this browser too, so nothing is lost when the server cannot be reached. Only for use in the browser.
 */
export function usePractice(videoId: string, lines: TranscriptSegment[]) {
  const [key] = useState(() => marksKey(currentOwner(window.localStorage, window.sessionStorage), videoId));
  const [practice, setPractice] = useState<Practice>(() => ({ index: 0, ...fromStored(lines, readKept(key)) }));
  const [opened] = useState(practice);
  // nothing is sent before the server has said what it holds, or this browser would wipe another device's marks
  const [synced, setSynced] = useState(false);
  const unsent = useRef<StoredMarks | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback((keepalive: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    const marks = unsent.current;
    if (!marks) return;
    unsent.current = null;
    videoPracticeApi.save(videoId, marks, keepalive).then(
      () => {
        // a newer change may have been made while this one was on its way
        if (JSON.stringify(readStored(readKept(key))) === JSON.stringify(marks)) keep(key, marks);
      },
      () => {}, // still marked pending: sent again with the next change or the next visit
    );
  }, [videoId, key]);

  useEffect(() => {
    let gone = false;
    videoPracticeApi.get(videoId).then(
      ({ marks }) => {
        if (gone) return;
        const local = readKept(key);
        const base = local?.pending ? joinStored(marks, local) : (marks ?? local);
        // marks made before the server kept them go up now
        const owed = marks ? !!local?.pending : !!local && JSON.stringify(readStored(local)) !== JSON.stringify(readStored(null));
        if (base) keep(key, { ...readStored(base), pending: owed });
        setPractice((now) => ({ index: now.index, ...withChanges(fromStored(lines, base), opened, now) }));
        setSynced(true);
      },
      () => {}, // offline: this browser's copy stands, and is joined with the server's next time
    );
    return () => {
      gone = true;
    };
  }, [videoId, key, lines, opened]);

  useEffect(() => {
    const before = readKept(key);
    const marks = toStored(lines, practice, before);
    const pending = !!before?.pending || JSON.stringify(marks) !== JSON.stringify(toStored(lines, fromStored(lines, before), before));
    keep(key, { ...marks, pending });
    if (!synced || !pending) return;
    unsent.current = marks;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => send(false), SAVE_DELAY_MS);
  }, [key, lines, practice.reads, practice.hard, practice.fill, practice.quiz, synced, send]); // eslint-disable-line react-hooks/exhaustive-deps -- the line being read is not saved

  // leaving before the delay is up
  useEffect(() => {
    const leave = () => send(true);
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [send]);

  return [practice, setPractice] as const;
}
