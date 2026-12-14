"use client";

import { useCallback, useEffect, useState } from 'react';
import { focusApi } from '@/lib/focusApi';
import { toast } from '@/lib/toastStore';
import { useAuth } from '@/lib/authContext';
import { useCamera } from '../../presence/CameraButton';

const EVERY_MS = 2000;
type Pictures = Record<number, { frame: string; takenAt: number; reports?: number }>;

/** The live stills of the public room, or of one group, with the viewer's report and the admin's switch. */
export function useCameras(group?: number) {
  const [pictures, setPictures] = useState<Pictures>({});
  // a reported picture is not shown to the one who reported it again
  const [hidden, setHidden] = useState<number[]>([]);

  // Once this tab has had the camera on, the server's still of oneself is only an echo: after turning
  // the camera off it must go at once, not sit frozen until the next poll.
  const myId = useAuth().user?.id;
  const { on } = useCamera();
  const [wasOn, setWasOn] = useState(on);
  if (on && !wasOn) setWasOn(true);

  const load = useCallback(async () => {
    const list = await focusApi.getCameras(group).catch(() => []);
    // the server says how old each still is, so a wrong clock on either side does not matter
    const now = Date.now();
    setPictures(Object.fromEntries((Array.isArray(list) ? list : []).map((p) => [p.userId, { frame: p.frame, reports: p.reports, takenAt: now - (p.ageMs ?? 0) }])));
  }, [group]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, EVERY_MS);
    return () => clearInterval(timer);
  }, [load]);

  const report = async (userId: number, name: string) => {
    if (!window.confirm(`Báo cáo camera của ${name}? Bạn sẽ không thấy camera này nữa.`)) return;
    setHidden((ids) => [...ids, userId]);
    await focusApi.reportCamera(userId).catch(() => {});
    toast.success('Đã gửi báo cáo cho quản trị viên.');
  };

  const block = async (userId: number, name: string) => {
    if (!window.confirm(`Tắt camera của ${name}?`)) return;
    await focusApi.blockCamera(userId).catch(() => {});
    await load();
  };

  const of = (userId: number) => (hidden.includes(userId) || (userId === myId && wasOn && !on) ? undefined : pictures[userId]);
  return { of, report, block };
}
