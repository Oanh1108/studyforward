"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { messagingApi, type Report } from '@/lib/messagingApi';
import { timeLabel } from '@/lib/messages';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { MessageFileView } from './MessageFileView';

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} aria-label={title} onClose={onClose} className="m-auto w-[min(34rem,94vw)] rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] backdrop:bg-black/60">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3">
        <h2 className="text-base font-extrabold">{title}</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Đóng" className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] ${focusRing}`}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}

/** One message to every account. It cannot be taken back, so it says so before the button. */
export function AnnounceDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const { sent } = await messagingApi.announce(text.trim());
      toast.success(`Đã gửi thông báo đến ${sent} tài khoản.`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, 'Chưa gửi được thông báo.'));
      setSending(false);
    }
  };
  return (
    <Dialog title="Gửi thông báo cho tất cả" onClose={onClose}>
      <form onSubmit={send} className="space-y-3">
        <textarea aria-label="Nội dung thông báo" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} autoFocus className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--brand)]" />
        <p className="text-xs text-[var(--text-muted)]">Mọi tài khoản đang hoạt động sẽ nhận được tin này. Đã gửi thì không thu hồi được.</p>
        <button type="submit" disabled={!text.trim() || sending} className={`${primaryButton} w-full justify-center`}>
          {sending ? 'Đang gửi…' : 'Gửi cho tất cả'}
        </button>
      </form>
    </Dialog>
  );
}

/** The messages people reported: the only private messages an admin is shown. */
export function ReportsDialog({ onClose }: { onClose: () => void }) {
  const [reports, setReports] = useState<Report[] | null>(null);
  const load = useCallback(() => {
    messagingApi.reports().then(setReports, (e) => toast.error(errorMessage(e, 'Chưa tải được báo cáo.')));
  }, []);
  useEffect(load, [load]);
  const done = async (id: number) => {
    try {
      await messagingApi.dismissReport(id);
      load();
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa cập nhật được.'));
    }
  };
  return (
    <Dialog title="Tin nhắn bị báo cáo" onClose={onClose}>
      {reports === null && <Loader2 className="mx-auto h-6 w-6 animate-spin" aria-label="Đang tải" />}
      {reports?.length === 0 && <p className="text-center text-sm text-[var(--text-muted)]">Không có báo cáo nào.</p>}
      <ul className="space-y-3">
        {reports?.map((r) => (
          <li key={r.id} className="space-y-2 rounded-2xl border border-[var(--border)] p-3">
            <p className="text-xs text-[var(--text-secondary)]">
              <b>{r.sender.name}</b> ({r.sender.email}) gửi cho <b>{r.recipient.name}</b> · {timeLabel(r.createdAt, new Date())}
            </p>
            {r.text && <p className="whitespace-pre-wrap break-words rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-sm">{r.text}</p>}
            {r.file && <MessageFileView file={r.file} />}
            <button type="button" onClick={() => done(r.id)} className={`${quietButton} !min-h-8 !text-xs`}>Đã xử lý xong</button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
