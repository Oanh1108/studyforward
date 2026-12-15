"use client";

import { Link2, Video, Camera } from 'lucide-react';
import type { GroupKind, GroupMedia } from '@/lib/studyGroupsApi';
import { studyGroupsApi } from '@/lib/studyGroupsApi';
import { stopCamera } from '@/lib/focus/camera';
import { RUN_EVENT } from '@/lib/focus/presence';
import { toast } from '@/lib/toastStore';
import { focusRing } from '../../dictation/PracticeParts';

export const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';
export const field = `w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] ${focusRing}`;
export const smallButton = `inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3 text-xs font-bold disabled:opacity-50 ${focusRing}`;
export const solid = `${smallButton} bg-[var(--brand)] text-white hover:opacity-90`;
export const outline = `${smallButton} border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]`;
export const danger = `${smallButton} text-red-600 hover:bg-red-500/10 dark:text-red-300`;

export const KINDS: { value: GroupKind; label: string; hint: string }[] = [
  { value: 'fixed', label: 'Nhóm cố định', hint: 'Duyệt một lần, hôm sau vào lại được' },
  { value: 'once', label: 'Phòng một lần', hint: 'Tự đóng sau 12 giờ' },
];

export const MEDIA: { value: GroupMedia; label: string; Icon: typeof Camera }[] = [
  { value: 'quiet', label: 'Yên lặng với ảnh camera', Icon: Camera },
  { value: 'call', label: 'Gọi video và mic', Icon: Video },
  { value: 'meet', label: 'Link Google Meet', Icon: Link2 },
];

export const kindName = (k: GroupKind) => KINDS.find((x) => x.value === k)?.label ?? '';
export const mediaName = (m: GroupMedia) => MEDIA.find((x) => x.value === m)?.label ?? '';

/** The question before a group is deleted, wherever it is asked from. */
export const deleteQuestion = (id: number, name: string, done: (ok: boolean) => void) => ({
  title: `Xóa nhóm "${name}"?`,
  message: 'Mọi người sẽ không vào được nữa và link mời hết hiệu lực. Không khôi phục được.',
  confirmLabel: 'Xóa nhóm',
  action: () => attempt(() => studyGroupsApi.end(id)).then(done),
});

export function Chip({ children, warn = false }: { children: React.ReactNode; warn?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${warn ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'border-[var(--text-muted)]/30 bg-[var(--bg-muted)] text-[var(--text-secondary)]'}`}>
      {children}
    </span>
  );
}

/** Runs one action against the server and says why if it is refused; answers whether it worked. */
export async function attempt(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Không làm được, hãy thử lại.');
    return false;
  }
}

/** Moves where the learner is seen: into a group, or (null) back to the public room. */
export async function moveTo(groupId: number | null): Promise<boolean> {
  // a camera left on would carry its picture to the other audience
  stopCamera();
  const moved = await attempt(() => (groupId === null ? studyGroupsApi.studyPublic() : studyGroupsApi.studyIn(groupId)));
  // a run already going checks in again at once
  if (moved) window.dispatchEvent(new Event(RUN_EVENT));
  return moved;
}
