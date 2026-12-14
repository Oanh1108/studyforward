"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, ExternalLink, Play } from 'lucide-react';
import { studyGroupsApi, type GroupDetail, type GroupMedia, type GroupMember } from '@/lib/studyGroupsApi';
import { groupLink } from '@/lib/focus/invite';
import { loadRun } from '@/lib/focus/timer';
import { currentOwner } from '@/lib/dictation/owner';
import { useAuth } from '@/lib/authContext';
import { LearnerCard } from '../LearnerCard';
import { useCameras } from '../useCameras';
import { focusRing, primaryButton } from '../../dictation/PracticeParts';
import { CallRoom } from './CallRoom';
import { ConfirmDialog, type Question } from './ConfirmDialog';
import { Chip, MEDIA, attempt, card, danger, deleteQuestion, field, kindName, mediaName, moveTo, outline, solid } from './shared';

function InviteBox({ group, onInvited }: { group: GroupDetail['group']; onInvited: () => void }) {
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);
  const [link] = useState(() => groupLink(window.location.origin, group.code));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the link is on screen to copy by hand */
    }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await attempt(() => studyGroupsApi.invite(group.id, email))) {
      setEmail('');
      setSent(true);
      onInvited();
    }
  };

  return (
    <section aria-label="Mời vào nhóm" className={`${card} space-y-2 p-4`}>
      <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Mời vào nhóm</h3>
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Link mời" onFocus={(e) => e.currentTarget.select()} className={field} />
        <button type="button" onClick={() => void copy()} className={outline}>
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <p className="text-xs text-[var(--text-muted)]">Ai mở link cũng chỉ xin vào được, chủ phòng duyệt mới vào.</p>
      {group.isOwner && (
        <form onSubmit={send} className="flex gap-2">
          <input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} placeholder="Email của bạn học" aria-label="Email người được mời" className={field} />
          <button type="submit" className={solid}>Gửi mời</button>
        </form>
      )}
      {sent && <p role="status" className="text-xs text-[var(--brand-text)]">Nếu email này có tài khoản, lời mời đã hiện trong mục Nhóm của tôi của họ.</p>}
    </section>
  );
}

function People({ detail, onChanged }: { detail: GroupDetail; onChanged: () => void }) {
  const { id, isOwner } = detail.group;
  const act = (action: () => Promise<unknown>) => void attempt(action).then(onChanged);
  const [question, setQuestion] = useState<Question | null>(null);
  const waiting = detail.members.filter((m) => m.status === 'pending');
  const others = detail.members.filter((m) => m.status !== 'pending');
  const studying = new Set(detail.learners.map((l) => l.userId));
  const state = (m: GroupMember) => (m.status === 'invited' ? 'Đã mời, chưa trả lời' : studying.has(m.userId) ? 'Đang học' : 'Chưa vào học');

  return (
    <>
      {waiting.length > 0 && (
        <section aria-label="Yêu cầu chờ duyệt" className={`${card} space-y-2 !border-amber-500/40 p-4`}>
          <h3 className="flex items-center justify-between text-sm font-extrabold text-[var(--text-primary)]">
            Yêu cầu chờ duyệt <Chip warn>{waiting.length}</Chip>
          </h3>
          <ul className="space-y-2">
            {waiting.map((m) => (
              <li key={m.userId} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--text-primary)]">{m.name}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{m.email}</p>
                </div>
                <button type="button" onClick={() => act(() => studyGroupsApi.approve(id, m.userId))} className={solid}>Duyệt</button>
                <button type="button" onClick={() => act(() => studyGroupsApi.remove(id, m.userId))} className={outline}>Từ chối</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Thành viên" className={`${card} p-4`}>
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Thành viên ({others.filter((m) => m.status === 'member').length})</h3>
        <ul className="mt-1 max-h-56 divide-y divide-[var(--border)] overflow-y-auto">
          {others.map((m) => (
            <li key={m.userId} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">{m.name}</p>
                <p className={`text-xs ${studying.has(m.userId) ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`}>{state(m)}</p>
              </div>
              {m.isOwner ? (
                <Chip>Chủ phòng</Chip>
              ) : isOwner && (
                <button type="button" onClick={() => setQuestion({ title: `Xóa ${m.name} khỏi nhóm?`, message: 'Người này không tự xin vào lại được, trừ khi bạn mời lại.', confirmLabel: m.status === 'invited' ? 'Thu hồi' : 'Xóa', action: () => attempt(() => studyGroupsApi.remove(id, m.userId)).then(onChanged) })} className={danger}>
                  {m.status === 'invited' ? 'Thu hồi' : 'Xóa'}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      {question && <ConfirmDialog {...question} onClose={() => setQuestion(null)} />}
    </>
  );
}

/** The owner's way to change how the group studies, or to close it. */
function Settings({ detail, onChanged, onClosed }: { detail: GroupDetail; onChanged: () => void; onClosed: () => void }) {
  const { id, name, media, meetLink } = detail.group;
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState(meetLink);
  const change = (next: { media?: GroupMedia; meetLink?: string }) => void attempt(() => studyGroupsApi.update(id, next)).then(onChanged);

  return (
    <section aria-label="Cài đặt nhóm" className={`${card} space-y-2 p-4`}>
      <label className="block text-xs font-bold text-[var(--text-secondary)]">
        Hình thức học
        <select value={media} onChange={(e) => change({ media: e.target.value as GroupMedia })} className={`${field} mt-1`}>
          {MEDIA.map((m) => (
            <option key={m.value} value={m.value} disabled={m.value === 'call' && !detail.callEnabled}>{m.label}</option>
          ))}
        </select>
      </label>
      {media === 'meet' && (
        <form onSubmit={(e) => { e.preventDefault(); change({ meetLink: link }); }} className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link Google Meet" placeholder="https://meet.google.com/..." className={field} />
          <button type="submit" className={outline}>Lưu</button>
        </form>
      )}
      <button type="button" onClick={() => setAsking(true)} className={danger}>
        Xóa nhóm
      </button>
      {asking && <ConfirmDialog {...deleteQuestion(id, name, (ok) => ok && onClosed())} onClose={() => setAsking(false)} />}
    </section>
  );
}

/** One private group, seen by a member: who is studying, the call or the Meet link, and who belongs to it. */
export function GroupRoom({ detail, onBack, onChanged }: { detail: GroupDetail; onBack: () => void; onChanged: () => void }) {
  const { group, learners, studyingHere } = detail;
  const router = useRouter();
  const { isAdmin } = useAuth();
  const cameras = useCameras(group.id);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const study = async () => {
    if (!(await moveTo(group.id))) return;
    onChanged();
    const run = loadRun(window.localStorage, currentOwner(window.localStorage, window.sessionStorage));
    // someone already timing stays; the others go to pick a place and a length
    if (!run) router.push('/flights');
  };
  const goPublic = async () => {
    if (await moveTo(null)) onChanged();
  };
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="space-y-4">
      <header className={`${card} flex flex-wrap items-center gap-3 p-4`}>
        <button type="button" onClick={onBack} aria-label="Về danh sách nhóm" title="Về danh sách nhóm" className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold text-[var(--text-primary)]">{group.name}</h1>
          <p className="flex flex-wrap gap-1.5">
            <Chip>{kindName(group.kind)}</Chip>
            <Chip>{mediaName(group.media)}</Chip>
            <Chip>{learners.length} đang học</Chip>
          </p>
        </div>
        {studyingHere && <button type="button" onClick={() => void goPublic()} className={outline}>Chuyển sang phòng chung</button>}
        <button type="button" onClick={() => void study()} className={`${primaryButton} ${focusRing} inline-flex items-center gap-2`}>
          <Play className="h-4 w-4" aria-hidden="true" /> {studyingHere ? 'Học tiếp trong nhóm' : 'Vào học trong nhóm'}
        </button>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-4">
          {group.media === 'call' && <CallRoom groupId={group.id} />}
          {group.media === 'meet' && (
            <section aria-label="Google Meet" className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <p className="text-sm text-[var(--text-secondary)]">{group.meetLink ? 'Nói chuyện với nhóm trên Google Meet.' : 'Chủ phòng chưa dán link Google Meet.'}</p>
              {group.meetLink && (
                <a href={group.meetLink} target="_blank" rel="noopener noreferrer" className={`${primaryButton} ${focusRing} inline-flex items-center gap-2`}>
                  Mở Google Meet <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </section>
          )}

          {learners.length === 0 ? (
            <div className={`${card} p-8 text-center`}>
              <p className="text-sm font-extrabold text-[var(--text-primary)]">Chưa ai trong nhóm đang học</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">Bấm &quot;Vào học trong nhóm&quot; rồi chọn một góc học. Phòng chung sẽ không thấy bạn.</p>
            </div>
          ) : (
            <>
              {!studyingHere && group.media === 'quiet' && <p className="px-1 text-xs text-[var(--text-muted)]">Camera của nhóm chỉ hiện với người đang học trong nhóm.</p>}
              <ul aria-label="Đang học trong nhóm" className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {learners.map((l) => (
                  <LearnerCard
                    key={l.userId}
                    learner={l}
                    now={now}
                    picture={cameras.of(l.userId)}
                    onReport={() => void cameras.report(l.userId, l.name)}
                    onBlock={isAdmin ? () => void cameras.block(l.userId, l.name) : undefined}
                  />
                ))}
              </ul>
            </>
          )}
        </div>

        <aside className="space-y-3">
          <InviteBox group={group} onInvited={onChanged} />
          <People detail={detail} onChanged={onChanged} />
          {group.isOwner ? (
            <Settings key={`${group.media}:${group.meetLink}`} detail={detail} onChanged={onChanged} onClosed={onBack} />
          ) : (
            <button type="button" onClick={() => setLeaving(true)} className={danger}>Rời nhóm</button>
          )}
        </aside>
      </div>
      {leaving && (
        <ConfirmDialog
          title="Rời nhóm này?"
          message="Muốn vào lại, bạn phải xin và được chủ phòng duyệt."
          confirmLabel="Rời nhóm"
          action={() => attempt(() => studyGroupsApi.leave(group.id)).then((ok) => ok && onBack())}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  );
}
