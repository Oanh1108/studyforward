"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, ExternalLink, Mic, MicOff, Play } from 'lucide-react';
import { studyGroupsApi, type GroupDetail, type GroupMedia, type GroupMember } from '@/lib/studyGroupsApi';
import { groupLink } from '@/lib/focus/invite';
import { loadRun } from '@/lib/focus/timer';
import { callRoster, type OnCall } from '@/lib/studyGroupRoster';
import { currentOwner } from '@/lib/dictation/owner';
import { useAuth } from '@/lib/authContext';
import { LearnerCard } from '../LearnerCard';
import { useCameras } from '../useCameras';
import { focusRing, primaryButton } from '../../dictation/PracticeParts';
import { CallRoom } from './CallRoom';
import { ConfirmDialog, type Question } from './ConfirmDialog';
import { Chip, MEDIA, attempt, card, danger, deleteQuestion, field, kindName, mediaName, moveTo, outline, solid } from './shared';

function InviteBox({ group, onInvited, inCall = false }: { group: GroupDetail['group']; onInvited: () => void; inCall?: boolean }) {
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
    <section aria-label="Mời vào nhóm" className={`${inCall ? 'px-2' : 'p-4'} space-y-2.5`}>
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Mời vào nhóm</h3>
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Link mời" onFocus={(e) => e.currentTarget.select()} className="w-full min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 outline-none focus:border-rose-400" />
        <button type="button" onClick={() => void copy()} className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-100">
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? 'Đã chép' : 'Sao chép'}
        </button>
      </div>
      <p className="text-xs text-zinc-500">Ai mở link cũng chỉ xin vào được, trưởng nhóm duyệt mới vào.</p>
      {group.isOwner && (
        <form onSubmit={send} className="flex gap-2">
          <input type="email" required value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} placeholder="Email của bạn học" aria-label="Email người được mời" className="w-full min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-rose-400" />
          <button type="submit" className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl bg-zinc-900 px-3 text-xs font-bold text-white hover:bg-zinc-800">Gửi mời</button>
        </form>
      )}
      {sent && <p role="status" className="text-xs text-rose-600">Nếu email này có tài khoản, lời mời đã hiện trong mục Nhóm của tôi của họ.</p>}
    </section>
  );
}

/** `onCall`: given inside the call's own panel, so without a second frame, with who is on the line listed first. */
function People({ detail, onChanged, onCall }: { detail: GroupDetail; onChanged: () => void; onCall?: OnCall[] }) {
  const inCall = onCall !== undefined;
  const box = inCall ? 'px-2' : 'p-4';
  const { id, isOwner } = detail.group;
  const act = (action: () => Promise<unknown>) => void attempt(action).then(onChanged);
  const [question, setQuestion] = useState<Question | null>(null);
  const waiting = detail.members.filter((m) => m.status === 'pending');
  const others = detail.members.filter((m) => m.status !== 'pending');
  const studying = new Set(detail.learners.map((l) => l.userId));
  const state = (m: GroupMember) => (m.status === 'invited' ? 'Đã mời, chưa trả lời' : studying.has(m.userId) ? 'Đang học' : 'Chưa vào học');
  const away = (m: GroupMember) => (m.status === 'invited' ? state(m) : studying.has(m.userId) ? 'Đang học · chưa vào' : 'Chưa vào');
  const rows = onCall ? callRoster(onCall, others) : others.map((m) => ({ key: String(m.userId), name: m.name, member: m, live: undefined }));

  return (
    <>
      {waiting.length > 0 && (
        <section aria-label="Yêu cầu chờ duyệt" className={`${box} space-y-2 ${inCall ? '' : '!border-amber-500/40'}`}>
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

      <section aria-label="Thành viên" className={box}>
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{onCall ? `Trong cuộc gọi (${onCall.length})` : `Thành viên (${others.filter((m) => m.status === 'member').length})`}</h3>
        <ul className={`mt-1 ${inCall ? '' : 'max-h-56 divide-y divide-[var(--border)] overflow-y-auto'}`}>
          {rows.map(({ key, name, member: m, live }, i) => {
            const absent = inCall && !live;
            return (
              <li key={key} className="flex items-center gap-2 py-2">
                {inCall && <span aria-hidden="true" className={`mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${live ? 'bg-[#00897b] text-white' : 'bg-[var(--bg-muted)] text-[var(--text-primary)] opacity-50'}`}>{(name || '?').trim().charAt(0).toUpperCase()}</span>}
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-bold ${absent ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>{name}{live && i === 0 ? ' (bạn)' : ''}</p>
                  {!live && m && <p className={`text-xs ${studying.has(m.userId) ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`}>{inCall ? away(m) : state(m)}</p>}
                </div>
                {live && (live.mic ? <Mic className="h-4 w-4 shrink-0 text-[#8ab4f8]" aria-label="Đang bật mic" /> : <MicOff className="h-4 w-4 shrink-0 text-[#9aa0a6]" aria-label="Đang tắt mic" />)}
                {m?.isOwner ? (
                  <Chip>Trưởng nhóm</Chip>
                ) : isOwner && m && (
                  <button type="button" onClick={() => setQuestion({ title: `Xóa ${m.name} khỏi nhóm?`, message: 'Người này không tự xin vào lại được, trừ khi bạn mời lại.', confirmLabel: m.status === 'invited' ? 'Thu hồi' : 'Xóa', action: () => attempt(() => studyGroupsApi.remove(id, m.userId)).then(onChanged) })} className={danger}>
                    {m.status === 'invited' ? 'Thu hồi' : 'Xóa'}
                  </button>
                )}
              </li>
            );
          })}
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
    <section aria-label="Cài đặt nhóm" className="space-y-3 p-4">
      <label className="block text-xs font-extrabold uppercase tracking-wider text-zinc-500">
        Hình thức học
        <select value={media} onChange={(e) => change({ media: e.target.value as GroupMedia })} className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 outline-none focus:border-rose-400">
          {MEDIA.map((m) => (
            <option key={m.value} value={m.value} disabled={m.value === 'call' && !detail.callEnabled}>{m.label}</option>
          ))}
        </select>
      </label>
      {media === 'meet' && (
        <form onSubmit={(e) => { e.preventDefault(); change({ meetLink: link }); }} className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link Google Meet" placeholder="https://meet.google.com/..." className="w-full min-w-0 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-rose-400" />
          <button type="submit" className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-100">Lưu</button>
        </form>
      )}
      <div className="pt-1">
        <button type="button" onClick={() => setAsking(true)} className="inline-flex cursor-pointer items-center rounded-xl px-2 py-1.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50">
          Xóa nhóm này
        </button>
      </div>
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
  const emptyNote = learners.length === 0 ? (
    <>
      Chưa ai trong nhóm đang học. Bấm “<button type="button" onClick={() => void study()} className={`font-bold text-[var(--brand-text)] underline underline-offset-2 cursor-pointer rounded ${focusRing}`}>Chọn góc học</button>” để cả nhóm thấy bạn; phòng chung không thấy.
    </>
  ) : undefined;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-3 border-b border-zinc-100 pb-4">
        <button type="button" onClick={onBack} aria-label="Về danh sách nhóm" title="Về danh sách nhóm" className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 ${focusRing}`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-black tracking-tight text-zinc-900">{group.name}</h1>
          <p className="text-xs font-semibold text-zinc-500">
            {kindName(group.kind)} · {mediaName(group.media)} · {learners.length} đang học
          </p>
        </div>
        {studyingHere && <button type="button" onClick={() => void goPublic()} className="inline-flex h-9 cursor-pointer items-center rounded-full border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50">Chuyển sang phòng chung</button>}
        <button
          type="button"
          onClick={() => void study()}
          className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-bold transition-colors ${
            group.media === 'quiet' ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
          } ${focusRing}`}
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" /> {studyingHere ? 'Học tiếp trong nhóm' : group.media === 'quiet' ? 'Vào học trong nhóm' : 'Chọn góc học'}
        </button>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-4">
          {group.media === 'call' && (
            <CallRoom
              groupId={group.id}
              code={group.code}
              name={group.name}
              ownerId={String(detail.members.find((m) => m.isOwner)?.userId ?? '')}
              isOwner={group.isOwner}
              info={<InviteBox group={group} onInvited={onChanged} inCall />}
              people={(onCall) => <People detail={detail} onChanged={onChanged} onCall={onCall} />}
              waiting={detail.members.filter((m) => m.status === 'pending').length}
              note={emptyNote}
            />
          )}
          {group.media === 'meet' && (
            <section aria-label="Google Meet" className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <p className="text-sm text-[var(--text-secondary)]">{group.meetLink ? 'Nói chuyện với nhóm trên Google Meet.' : 'Trưởng nhóm chưa dán link Google Meet.'}</p>
              {group.meetLink && (
                <a href={group.meetLink} target="_blank" rel="noopener noreferrer" className={`${primaryButton} ${focusRing} inline-flex items-center gap-2`}>
                  Mở Google Meet <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              {emptyNote && <p className="w-full border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">{emptyNote}</p>}
            </section>
          )}

          {learners.length === 0 ? (
            group.media === 'quiet' && (
              <div className={`${card} p-8 text-center`}>
                <p className="text-sm font-extrabold text-[var(--text-primary)]">Chưa ai trong nhóm đang học</p>
                <p className="mt-1 text-sm text-[var(--text-muted)]">Bấm &quot;Vào học trong nhóm&quot; rồi chọn một góc học. Phòng chung sẽ không thấy bạn.</p>
              </div>
            )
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

        <aside className="divide-y divide-zinc-200/80 overflow-hidden rounded-3xl border border-zinc-200/80 bg-zinc-50/50">
          <InviteBox group={group} onInvited={onChanged} />
          <People detail={detail} onChanged={onChanged} />
          {group.isOwner ? (
            <Settings key={`${group.media}:${group.meetLink}`} detail={detail} onChanged={onChanged} onClosed={onBack} />
          ) : (
            <div className="p-4">
              <button type="button" onClick={() => setLeaving(true)} className="inline-flex cursor-pointer items-center rounded-xl px-2 py-1.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50">Rời nhóm</button>
            </div>
          )}
        </aside>
      </div>
      {leaving && (
        <ConfirmDialog
          title="Rời nhóm này?"
          message="Muốn vào lại, bạn phải xin và được trưởng nhóm duyệt."
          confirmLabel="Rời nhóm"
          action={() => attempt(() => studyGroupsApi.leave(group.id)).then((ok) => ok && onBack())}
          onClose={() => setLeaving(false)}
        />
      )}
    </div>
  );
}
