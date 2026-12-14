"use client";

import { useState } from 'react';
import { Mail, PlusCircle, Users, X } from 'lucide-react';
import { studyGroupsApi, type GroupDraft, type GroupList as Listing } from '@/lib/studyGroupsApi';
import { primaryButton, focusRing } from '../../dictation/PracticeParts';
import { Chip, KINDS, MEDIA, attempt, card, deleteQuestion, field, kindName, mediaName, outline, solid } from './shared';
import { ConfirmDialog, type Question } from './ConfirmDialog';

const EMPTY: GroupDraft = { name: '', kind: 'fixed', media: 'quiet', meetLink: '' };

const choice = (on: boolean) =>
  `flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand)] ${on ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] text-[var(--text-secondary)]'}`;

function CreateForm({ callEnabled, onCreated }: { callEnabled: boolean; onCreated: (code: string) => void }) {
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
    <form onSubmit={submit} aria-label="Tạo nhóm học riêng" className={`${card} space-y-3 p-5`}>
      <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--text-primary)]">
        <PlusCircle className="h-4 w-4 text-[var(--brand-text)]" aria-hidden="true" /> Tạo nhóm học riêng
      </h2>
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

/** The learner's invitations and groups, with the form that makes a new one. */
export function GroupList({ listing, onOpen, onChanged }: { listing: Listing; onOpen: (code: string) => void; onChanged: () => void }) {
  const invitations = listing.groups.filter((g) => g.status === 'invited');
  const mine = listing.groups.filter((g) => g.status !== 'invited');
  const [question, setQuestion] = useState<Question | null>(null);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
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

        {mine.length === 0 && (
          <div className={`${card} p-8 text-center`}>
            <Users className="mx-auto h-8 w-8 text-[var(--brand-text)]" aria-hidden="true" />
            <p className="mt-2 text-sm font-extrabold text-[var(--text-primary)]">Bạn chưa ở nhóm nào</p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Tạo một nhóm rồi gửi link cho bạn học. Chỉ người bạn duyệt mới vào được.</p>
          </div>
        )}

        <ul className="space-y-3">
          {mine.map((g) => (
            <li key={g.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <div className="min-w-0 space-y-1.5">
                <p className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
                  <span className="truncate">{g.name}</span>
                  {g.isOwner && <Chip>Chủ phòng</Chip>}
                </p>
                <p className="flex flex-wrap gap-1.5">
                  <Chip>{kindName(g.kind)}</Chip>
                  <Chip>{mediaName(g.media)}</Chip>
                  {g.waiting > 0 && <Chip warn>{g.waiting} yêu cầu chờ duyệt</Chip>}
                  {g.status === 'pending' && <Chip warn>Đang chờ duyệt</Chip>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onOpen(g.code)} className={g.status === 'member' ? solid : outline}>
                  {g.status === 'member' ? 'Vào nhóm' : 'Xem'}
                </button>
                {g.isOwner && (
                  <button type="button" onClick={() => setQuestion(deleteQuestion(g.id, g.name, onChanged))} aria-label={`Xóa nhóm ${g.name}`} title="Xóa nhóm" className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-600 ${focusRing}`}>
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <CreateForm callEnabled={listing.callEnabled} onCreated={onOpen} />
      {question && <ConfirmDialog {...question} onClose={() => setQuestion(null)} />}
    </div>
  );
}
