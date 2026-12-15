"use client";

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Clock, Loader2, UserPlus } from 'lucide-react';
import { studyGroupsApi, type GroupDetail, type GroupPreview } from '@/lib/studyGroupsApi';
import { focusRing, primaryButton } from '../../dictation/PracticeParts';
import { GroupRoom } from './GroupRoom';
import { Chip, attempt, card, kindName, mediaName, outline } from './shared';

const REFRESH_MS = 5000;

/**
 * What a group's link opens: the room for a member, else the request to be let in and the wait for the answer.
 * It asks again every few seconds, so an approval (or a removal) shows by itself.
 */
export function GroupGate({ code, onBack }: { code: string; onBack: () => void }) {
  const [preview, setPreview] = useState<GroupPreview | null>(null);
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await studyGroupsApi.preview(code);
      setPreview(next);
      setDetail(next.status === 'member' ? await studyGroupsApi.detail(next.id) : null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được nhóm.');
    }
  }, [code]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  if (detail) return <GroupRoom detail={detail} onBack={onBack} onChanged={() => void load()} />;

  const waiting = preview?.status === 'pending';
  return (
    <div className="flex justify-center py-6">
      <div className={`${card} w-full max-w-md space-y-3 p-6 text-center`}>
        {!preview && !error && <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--text-muted)]" aria-label="Đang tải" />}
        {!preview && error && <p role="alert" className="text-sm font-bold text-[var(--text-primary)]">{error}</p>}
        {preview && (
          <>
            <span className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${waiting ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-[var(--brand-light)] text-[var(--brand-text)]'}`}>
              {waiting ? <Clock className="h-6 w-6" aria-hidden="true" /> : <UserPlus className="h-6 w-6" aria-hidden="true" />}
            </span>
            <h1 className="text-lg font-extrabold text-[var(--text-primary)]">{preview.name}</h1>
            <p className="text-sm text-[var(--text-secondary)]">Trưởng nhóm: <b>{preview.ownerName}</b></p>
            <p className="flex justify-center gap-1.5">
              <Chip>{kindName(preview.kind)}</Chip>
              <Chip>{mediaName(preview.media)}</Chip>
            </p>
            {preview.status === 'removed' ? (
              <p className="text-sm text-[var(--text-muted)]">Trưởng nhóm chưa cho bạn vào nhóm này.</p>
            ) : waiting ? (
              <>
                <p role="status" className="text-sm text-[var(--text-muted)]">Đã gửi yêu cầu. Trang sẽ tự vào nhóm khi trưởng nhóm duyệt.</p>
                <button type="button" onClick={() => void attempt(() => studyGroupsApi.leave(preview.id)).then(load)} className={outline}>Hủy yêu cầu</button>
              </>
            ) : (
              <button type="button" onClick={() => void attempt(() => studyGroupsApi.join(code)).then(load)} className={`${primaryButton} ${focusRing} w-full`}>
                {preview.status === 'invited' ? 'Chấp nhận lời mời' : 'Xin vào nhóm'}
              </button>
            )}
          </>
        )}
        <button type="button" onClick={onBack} className={`inline-flex cursor-pointer items-center gap-1 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] ${focusRing}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Nhóm của tôi
        </button>
      </div>
    </div>
  );
}
