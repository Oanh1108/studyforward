"use client";

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, MoreVertical, Plus, PlusCircle, Trash2, Users, Video, X } from 'lucide-react';
import { studyGroupsApi, type GroupDraft, type GroupList as Listing } from '@/lib/studyGroupsApi';
import { groupLink } from '@/lib/focus/invite';
import { toast } from '@/lib/toastStore';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { primaryButton, focusRing } from '../../dictation/PracticeParts';
import { Chip, KINDS, MEDIA, attempt, card, deleteQuestion, field, kindName, mediaName, outline, solid } from './shared';
import { ConfirmDialog, type Question } from './ConfirmDialog';

type ListedGroup = Listing['groups'][number];

const EMPTY: GroupDraft = { name: '', kind: 'fixed', media: 'quiet', meetLink: '' };

const choice = (on: boolean) =>
  `flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand)] ${on ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] text-[var(--text-secondary)]'}`;

function formatStudying(names: string[]): string {
  const shown = names.slice(0, 3).join(', ');
  const extra = names.length - 3;
  return extra > 0 ? `Đang học: ${shown} +${extra}` : `Đang học: ${shown}`;
}

function CreateForm({
  callEnabled,
  onCreated,
  onClose,
}: {
  callEnabled: boolean;
  onCreated: (code: string) => void;
  onClose?: () => void;
}) {
  const [draft, setDraft] = useState<GroupDraft>(EMPTY);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await attempt(async () => {
      const group = await studyGroupsApi.create(draft);
      setDraft(EMPTY);
      onCreated(group.code);
    });
    setBusy(false);
  };

  return (
    <form onSubmit={submit} aria-label="Tạo nhóm học riêng" className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--text-primary)]">
          <PlusCircle className="h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden="true" /> Tạo nhóm học riêng
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-bold text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Đóng</span>
          </button>
        )}
      </div>
      <label className="block text-xs font-bold text-[var(--text-secondary)]">
        Tên nhóm
        <input required maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ví dụ: TOEIC 700 buổi tối" className={`${field} mt-1 font-normal`} />
      </label>
      <fieldset>
        <legend className="mb-1 text-xs font-bold text-[var(--text-secondary)]">Loại phòng</legend>
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((k) => (
            <label key={k.value} title={k.hint} className={choice(draft.kind === k.value)}>
              <input type="radio" name="kind" className="sr-only" checked={draft.kind === k.value} onChange={() => setDraft({ ...draft, kind: k.value })} />
              {k.label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">{KINDS.find((k) => k.value === draft.kind)?.hint}</p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-bold text-[var(--text-secondary)]">Hình thức học</legend>
        {MEDIA.map(({ value, label, Icon }) => {
          const off = value === 'call' && !callEnabled;
          return (
            <label key={value} className={`${choice(draft.media === value)} ${off ? '!cursor-not-allowed opacity-50' : ''}`}>
              <input type="radio" name="media" className="sr-only" disabled={off} checked={draft.media === value} onChange={() => setDraft({ ...draft, media: value })} />
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              {off && <span className="ml-auto text-xs font-semibold">Máy chủ chưa bật</span>}
            </label>
          );
        })}
      </fieldset>
      {draft.media === 'meet' && (
        <label className="block text-xs font-bold text-[var(--text-secondary)]">
          Link Google Meet (dán sau cũng được)
          <input value={draft.meetLink} onChange={(e) => setDraft({ ...draft, meetLink: e.target.value })} placeholder="https://meet.google.com/abc-defg-hij" className={`${field} mt-1 font-normal`} />
        </label>
      )}
      <button type="submit" disabled={busy || !draft.name.trim()} className={`${primaryButton} ${focusRing} w-full disabled:opacity-50`}>
        {busy ? 'Đang tạo...' : 'Tạo nhóm mới'}
      </button>
    </form>
  );
}

function CreateDialog({
  callEnabled,
  onCreated,
  onClose,
}: {
  callEnabled: boolean;
  onCreated: (code: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const close = () => {
    if (dialog.current?.open) dialog.current.close();
    else onClose();
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Tạo nhóm học riêng"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto max-h-[90dvh] w-[min(28rem,92vw)] overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/50"
    >
      <CreateForm
        callEnabled={callEnabled}
        onClose={close}
        onCreated={(code) => {
          close();
          onCreated(code);
        }}
      />
    </dialog>
  );
}

function GroupCard({
  group: g,
  onOpen,
  onDelete,
}: {
  group: ListedGroup;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copyInvite = async () => {
    const link = groupLink(window.location.origin, g.code);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(`Không sao chép được link mời: ${link}`);
    }
  };

  // only the owner is in it: what the card asks for is an invitation, not a visit
  const alone = g.isOwner && g.status === 'member' && g.members === 1;

  return (
    <li className={`${card} flex flex-col justify-between gap-4 p-5`}>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 truncate text-base font-extrabold text-[var(--text-primary)]" title={g.name}>
                {g.name}
              </h2>
              {g.isOwner && <Chip>Trưởng nhóm</Chip>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Chip>{kindName(g.kind)}</Chip>
              <Chip>
                {g.media === 'call' && <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {mediaName(g.media)}
              </Chip>
              {g.waiting > 0 && <Chip warn>{g.waiting} yêu cầu chờ duyệt</Chip>}
              {g.status === 'pending' && <Chip warn>Đang chờ duyệt</Chip>}
            </div>
          </div>
          {g.isOwner && (
            <ActionMenu
              label={`Tùy chọn nhóm ${g.name}`}
              panelClassName="w-44"
              button={<MoreVertical className="h-4 w-4" aria-hidden="true" />}
              buttonClassName={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={onDelete}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-red-600 hover:bg-red-500/10 dark:text-red-300 ${focusRing}`}
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Xóa nhóm
              </button>
            </ActionMenu>
          )}
        </div>

        {alone && (
          <p className="flex items-center gap-1.5 border-t border-[var(--border)]/70 pt-3 text-xs font-semibold text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            Mới có mình bạn, mời thêm bạn học
          </p>
        )}
        {g.status === 'member' && !alone && (
          <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-3 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
              <Users className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span>{g.members} thành viên</span>
            </p>
            {g.studying.length > 0 ? (
              <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                <span className="min-w-0 truncate" title={g.studying.join(', ')}>
                  {formatStudying(g.studying)}
                </span>
              </p>
            ) : (
              <p className="text-[var(--text-muted)]">Chưa ai đang học</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onOpen} className={`${g.status === 'member' && !alone ? solid : outline} min-h-9 flex-1`}>
          {g.status === 'member' ? 'Vào nhóm' : 'Xem'}
        </button>
        {g.status === 'member' && (
          <button type="button" onClick={() => void copyInvite()} className={`${alone ? solid : outline} min-h-9 flex-1`}>
            {copied ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            {copied ? 'Đã chép' : 'Sao chép link mời'}
          </button>
        )}
      </div>
    </li>
  );
}

/** The learner's invitations and groups, with a dialog to make a new one. */
export function GroupList({ listing, onOpen, onChanged }: { listing: Listing; onOpen: (code: string) => void; onChanged: () => void }) {
  const invitations = listing.groups.filter((g) => g.status === 'invited');
  const mine = listing.groups.filter((g) => g.status !== 'invited');
  const [question, setQuestion] = useState<Question | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="space-y-4">
      {invitations.length > 0 && (
        <div className="space-y-3">
          {invitations.map((g) => (
            <section key={g.id} aria-label={`Lời mời vào ${g.name}`} className={`${card} flex flex-wrap items-center gap-3 !border-[var(--brand)]/40 p-4`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand)] text-white"><Mail className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[var(--brand-text)]">Lời mời vào nhóm</p>
                <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">{g.name}</p>
                <p className="text-xs text-[var(--text-muted)]">{kindName(g.kind)} · {mediaName(g.media)}</p>
              </div>
              <button type="button" onClick={() => void attempt(() => studyGroupsApi.leave(g.id)).then(onChanged)} className={outline}>Từ chối</button>
              <button type="button" onClick={() => void attempt(() => studyGroupsApi.join(g.code)).then((ok) => (ok ? onOpen(g.code) : onChanged()))} className={solid}>Chấp nhận</button>
            </section>
          ))}
        </div>
      )}

      {mine.length === 0 && (
        <div className={`${card} p-8 text-center`}>
          <Users className="mx-auto h-8 w-8 text-[var(--brand-text)]" aria-hidden="true" />
          <p className="mt-2 text-sm font-extrabold text-[var(--text-primary)]">Bạn chưa ở nhóm nào</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Tạo một nhóm rồi gửi link cho bạn học. Chỉ người bạn duyệt mới vào được.</p>
        </div>
      )}

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {mine.map((g) => (
          <GroupCard
            key={g.id}
            group={g}
            onOpen={() => onOpen(g.code)}
            onDelete={() => setQuestion(deleteQuestion(g.id, g.name, onChanged))}
          />
        ))}
        <li className="flex">
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={`group flex min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-dashed border-[var(--border)] bg-[var(--bg-card)]/60 p-6 text-sm font-extrabold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-light)]/40 hover:text-[var(--brand-text)] ${focusRing}`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--brand-text)] transition-colors group-hover:bg-[var(--brand)] group-hover:text-white">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Tạo nhóm mới</span>
          </button>
        </li>
      </ul>

      {creating && (
        <CreateDialog
          callEnabled={listing.callEnabled}
          onCreated={onOpen}
          onClose={() => setCreating(false)}
        />
      )}
      {question && <ConfirmDialog {...question} onClose={() => setQuestion(null)} />}
    </div>
  );
}
