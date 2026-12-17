"use client";

import { useEffect, useRef, useState } from 'react';
import { Check, Link2, Mail, MoreVertical, Plus, PlusCircle, Trash2, Users, Video, X } from 'lucide-react';
import { studyGroupsApi, type GroupDraft, type GroupList as Listing } from '@/lib/studyGroupsApi';
import { groupLink } from '@/lib/focus/invite';
import { toast } from '@/lib/toastStore';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { focusRing } from '../../dictation/PracticeParts';
import { KINDS, MEDIA, attempt, deleteQuestion, kindName, mediaName } from './shared';
import { ConfirmDialog, type Question } from './ConfirmDialog';

type ListedGroup = Listing['groups'][number];

const EMPTY: GroupDraft = { name: '', kind: 'fixed', media: 'quiet', meetLink: '' };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.trim().slice(0, 2).toUpperCase() || 'NH';
}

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
    <form onSubmit={submit} aria-label="Tạo nhóm học riêng" className="space-y-4 p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-black tracking-tight text-zinc-900">
          <PlusCircle className="h-5 w-5 shrink-0 text-rose-500" aria-hidden="true" /> Tạo nhóm học riêng
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 ${focusRing}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <label className="block text-xs font-bold text-zinc-700">
        Tên nhóm
        <input
          required
          maxLength={60}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Ví dụ: TOEIC 700 buổi tối"
          className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-normal text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-rose-400 focus:bg-white"
        />
      </label>

      <fieldset>
        <legend className="mb-1.5 text-xs font-bold text-zinc-700">Loại phòng</legend>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1">
          {KINDS.map((k) => {
            const active = draft.kind === k.value;
            return (
              <label
                key={k.value}
                title={k.hint}
                className={`flex cursor-pointer items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                  active ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <input
                  type="radio"
                  name="kind"
                  className="sr-only"
                  checked={active}
                  onChange={() => setDraft({ ...draft, kind: k.value })}
                />
                {k.label}
              </label>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">{KINDS.find((k) => k.value === draft.kind)?.hint}</p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-bold text-zinc-700">Hình thức học</legend>
        <div className="space-y-2">
          {MEDIA.map(({ value, label, Icon }) => {
            const off = value === 'call' && !callEnabled;
            const active = draft.media === value;
            return (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? 'border-rose-500 bg-rose-50/70 text-rose-950'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50/60'
                } ${off ? '!cursor-not-allowed opacity-50' : ''}`}
              >
                <input
                  type="radio"
                  name="media"
                  className="sr-only"
                  disabled={off}
                  checked={active}
                  onChange={() => setDraft({ ...draft, media: value })}
                />
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-rose-500 text-white' : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">{label}</span>
                {off && <span className="text-xs font-medium text-zinc-400">Máy chủ chưa bật</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      {draft.media === 'meet' && (
        <label className="block text-xs font-bold text-zinc-700">
          Link Google Meet (dán sau cũng được)
          <input
            value={draft.meetLink}
            onChange={(e) => setDraft({ ...draft, meetLink: e.target.value })}
            placeholder="https://meet.google.com/abc-defg-hij"
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm font-normal text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-rose-400 focus:bg-white"
          />
        </label>
      )}

      <button
        type="submit"
        disabled={busy || !draft.name.trim()}
        className={`flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white transition-colors hover:bg-zinc-800 disabled:cursor-default disabled:opacity-50 ${focusRing}`}
      >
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
      className="m-auto max-h-[90dvh] w-[min(28rem,92vw)] overflow-y-auto rounded-3xl border border-zinc-200/80 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-xs"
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

  const alone = g.isOwner && g.status === 'member' && g.members === 1;

  return (
    <li className="flex flex-col justify-between gap-4 rounded-3xl border border-zinc-200/80 bg-white p-5 transition-all hover:border-zinc-300 hover:shadow-md">
      <div className="space-y-3.5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-sm font-black tracking-tight text-white shadow-xs"
          >
            {initialsOf(g.name)}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="min-w-0 truncate text-base font-extrabold text-zinc-900" title={g.name}>
                {g.name}
              </h2>
              {g.isOwner && (
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                  Trưởng nhóm
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                {kindName(g.kind)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                {g.media === 'call' && <Video className="h-3 w-3 shrink-0 text-rose-500" aria-hidden="true" />}
                {mediaName(g.media)}
              </span>
              {g.waiting > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  {g.waiting} chờ duyệt
                </span>
              )}
              {g.status === 'pending' && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  Đang chờ duyệt
                </span>
              )}
            </div>
          </div>

          {g.isOwner && (
            <ActionMenu
              label={`Tùy chọn nhóm ${g.name}`}
              panelClassName="w-44"
              button={<MoreVertical className="h-4 w-4" aria-hidden="true" />}
              buttonClassName={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 ${focusRing}`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={onDelete}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 ${focusRing}`}
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Xóa nhóm
              </button>
            </ActionMenu>
          )}
        </div>

        <div className="border-t border-zinc-100 pt-3 text-xs">
          {alone ? (
            <p className="flex items-center gap-1.5 font-medium text-zinc-500">
              <Users className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
              Mới có mình bạn · mời thêm bạn học
            </p>
          ) : g.status === 'member' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-zinc-600">
                <Users className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                {g.members} thành viên
              </span>
              {g.studying.length > 0 ? (
                <span className="flex items-center gap-1.5 truncate font-semibold text-emerald-600" title={g.studying.join(', ')}>
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span className="truncate">{formatStudying(g.studying)}</span>
                </span>
              ) : (
                <span className="text-zinc-400">Chưa ai đang học</span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpen}
          className={`inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-zinc-900 px-4 text-xs font-bold text-white transition-colors hover:bg-zinc-800 ${focusRing}`}
        >
          {g.status === 'member' ? 'Vào nhóm' : 'Xem'}
        </button>
        {g.status === 'member' && (
          <button
            type="button"
            onClick={() => void copyInvite()}
            className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 transition-colors hover:bg-zinc-50 ${focusRing}`}
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{copied ? 'Đã chép' : 'Link'}</span>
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
    <div className="space-y-5">
      {invitations.length > 0 && (
        <div className="space-y-3">
          {invitations.map((g) => (
            <section
              key={g.id}
              aria-label={`Lời mời vào ${g.name}`}
              className="flex flex-wrap items-center gap-3 rounded-3xl border border-rose-200 bg-rose-50/60 p-4"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500 text-white">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-rose-600">Lời mời vào nhóm</p>
                <p className="truncate text-sm font-extrabold text-zinc-900">{g.name}</p>
                <p className="text-xs text-zinc-500">{kindName(g.kind)} · {mediaName(g.media)}</p>
              </div>
              <button
                type="button"
                onClick={() => void attempt(() => studyGroupsApi.leave(g.id)).then(onChanged)}
                className={`inline-flex h-9 cursor-pointer items-center rounded-full border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50 ${focusRing}`}
              >
                Từ chối
              </button>
              <button
                type="button"
                onClick={() => void attempt(() => studyGroupsApi.join(g.code)).then((ok) => (ok ? onOpen(g.code) : onChanged()))}
                className={`inline-flex h-9 cursor-pointer items-center rounded-full bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 ${focusRing}`}
              >
                Chấp nhận
              </button>
            </section>
          ))}
        </div>
      )}

      {mine.length === 0 && (
        <div className="rounded-3xl border border-zinc-200/80 bg-zinc-50/60 p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <Users className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-extrabold text-zinc-900">Bạn chưa ở nhóm nào</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500">
            Tạo một nhóm rồi gửi link cho bạn học. Chỉ người bạn duyệt mới vào được.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={`mt-5 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-zinc-900 px-5 text-sm font-bold text-white transition-colors hover:bg-zinc-800 ${focusRing}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Tạo nhóm mới
          </button>
        </div>
      )}

      {mine.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
              className={`group flex min-h-48 w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-3xl border-2 border-dashed border-zinc-200 bg-zinc-50/40 p-6 text-sm font-bold text-zinc-600 transition-colors hover:border-rose-400 hover:bg-rose-50/40 hover:text-rose-600 ${focusRing}`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-zinc-500 shadow-2xs transition-colors group-hover:bg-rose-500 group-hover:text-white">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>+ Tạo nhóm mới</span>
            </button>
          </li>
        </ul>
      )}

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
