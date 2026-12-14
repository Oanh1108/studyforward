"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flag, Loader2, Paperclip, Send, UserMinus, X } from 'lucide-react';
import { messagingApi, type Contact, type Message } from '@/lib/messagingApi';
import { ACCEPTED_FILES, prepareFile, type OutgoingFile } from '@/lib/tutor/files';
import { mergeMessages, timeLabel } from '@/lib/messages';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing } from '../dictation/PracticeParts';
import { MessageFileView } from './MessageFileView';

const POLL_MS = 3000;
const round = `flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40 ${focusRing}`;

/** One chat, refreshed while it is on screen. Give it a `key` of the person, so another chat starts clean. */
export function Conversation({ contact, onBack, onChanged }: { contact: Contact; onBack: () => void; onChanged: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [readUpTo, setReadUpTo] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<OutgoingFile | null>(null);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // stay at the bottom as messages arrive, unless the reader scrolled up
  const follow = useRef(true);
  const newest = useRef(0);
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);

  const add = useCallback((incoming: Message[]) => {
    setMessages((old) => mergeMessages(old ?? [], incoming));
    newest.current = Math.max(newest.current, ...incoming.map((m) => m.id), 0);
  }, []);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    let first = true;
    const load = async () => {
      if (!document.hidden || first) {
        try {
          const page = await messagingApi.thread(contact.id, newest.current ? { after: newest.current } : {});
          if (!alive) return;
          add(page.messages);
          setReadUpTo(page.readUpTo);
          setFailed('');
          if (first) setHasMore(page.hasMore);
          // opening a chat, or receiving in it, changes the unread counts elsewhere
          if (first || page.messages.some((m) => !m.mine)) {
            window.dispatchEvent(new Event('messages:read'));
            changed.current();
          }
          first = false;
        } catch (e) {
          if (alive) setFailed(errorMessage(e, 'Chưa tải được tin nhắn.'));
        }
      }
      if (alive) timer = window.setTimeout(load, POLL_MS);
    };
    void load();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [contact.id, add]);

  useEffect(() => {
    const el = list.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const older = async () => {
    const firstId = messages?.[0]?.id;
    if (!firstId) return;
    try {
      const page = await messagingApi.thread(contact.id, { before: firstId });
      follow.current = false;
      add(page.messages);
      setHasMore(page.hasMore);
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa tải được tin cũ.'));
    }
  };

  const attach = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      setFile(await prepareFile(picked));
    } catch (e) {
      toast.error(errorMessage(e, 'Không đọc được tệp.'));
    }
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    try {
      const sent = await messagingApi.send(contact.id, { ...(body ? { text: body } : {}), ...(file ? { file: { name: file.name, mimeType: file.mimeType, data: file.data } } : {}) });
      follow.current = true;
      // do not move the poll cursor past messages that arrived while this one was on its way
      setMessages((old) => mergeMessages(old ?? [], [sent]));
      setText('');
      setFile(null);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa gửi được tin nhắn.'));
    } finally {
      setSending(false);
    }
  };

  const unfriend = async () => {
    try {
      await messagingApi.unfriend(contact.id);
      setLeaving(false);
      onBack();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa huỷ kết bạn được.'));
    }
  };

  const report = async () => {
    if (reporting === null) return;
    try {
      await messagingApi.report(reporting);
      setMessages((old) => (old ?? []).map((m) => (m.id === reporting ? { ...m, reported: true } : m)));
      toast.success('Đã gửi báo cáo cho admin.');
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa báo cáo được.'));
    } finally {
      setReporting(null);
    }
  };

  const lastRead = [...(messages ?? [])].reverse().find((m) => m.mine && m.id <= readUpTo)?.id;

  return (
    <section aria-label={`Trò chuyện với ${contact.name}`} className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
        <button type="button" onClick={onBack} aria-label="Quay lại danh sách" className={`${round} -ml-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden`}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <Avatar name={contact.name} src={contact.avatar} className="h-10 w-10 text-sm" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-extrabold text-[var(--text-primary)]">{contact.name}</h2>
          {contact.isAdmin && <p className="text-xs font-semibold text-[var(--brand-text)]">Hỗ trợ (admin)</p>}
        </div>
        {contact.friend && !contact.isAdmin && (
          <button type="button" onClick={() => setLeaving(true)} aria-label="Huỷ kết bạn" title="Huỷ kết bạn" className={`${round} text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600`}>
            <UserMinus className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </header>

      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        {failed && <p role="alert" className="pb-3 text-center text-xs font-semibold text-rose-600">{failed}</p>}
        {messages === null && !failed && <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--text-muted)]" aria-label="Đang tải" />}
        {messages?.length === 0 && <p className="py-10 text-center text-sm text-[var(--text-muted)]">Chưa có tin nhắn. Gửi lời chào đầu tiên đi.</p>}
        {hasMore && (
          <button type="button" onClick={older} className={`mx-auto mb-3 block cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold text-[var(--brand-text)] hover:underline ${focusRing}`}>
            Xem tin cũ hơn
          </button>
        )}
        <ol aria-live="polite" className="space-y-2">
          {messages?.map((m) => (
            <li key={m.id} className={`group flex items-end gap-1.5 ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[75%] flex-col gap-1 ${m.mine ? 'items-end' : 'items-start'}`}>
                {m.announcement && <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Thông báo từ admin</span>}
                {m.file && <MessageFileView file={m.file} />}
                {m.text && (
                  <p className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${m.mine ? 'rounded-br-md bg-[var(--brand)] text-[var(--on-brand)]' : 'rounded-bl-md bg-[var(--bg-muted)] text-[var(--text-primary)]'}`}>{m.text}</p>
                )}
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {timeLabel(m.createdAt, new Date())}
                  {m.id === lastRead ? ' · Đã xem' : ''}
                  {!m.mine && m.reported ? ' · Đã báo cáo' : ''}
                </span>
              </div>
              {!m.mine && !contact.isAdmin && !m.reported && (
                <button type="button" onClick={() => setReporting(m.id)} aria-label="Báo cáo tin nhắn" title="Báo cáo tin nhắn này" className={`mb-5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-subtle)] hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${focusRing}`}>
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>

      {/* the right padding keeps the send button clear of the floating tutor button */}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="border-t border-[var(--border)] p-3 pr-20">
        {file && (
          <p className="mb-2 inline-flex max-w-full items-center gap-2 rounded-xl bg-[var(--bg-subtle)] py-1.5 pl-3 pr-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <span className="truncate">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} aria-label={`Bỏ tệp ${file.name}`} className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--bg-muted)] ${focusRing}`}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </p>
        )}
        <div className="flex items-end gap-1 rounded-3xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1 focus-within:border-[var(--brand)]">
          <input ref={fileInput} type="file" accept={ACCEPTED_FILES} className="hidden" data-testid="message-file" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" onClick={() => fileInput.current?.click()} aria-label="Đính kèm ảnh hoặc tệp" title="Đính kèm ảnh, PDF hoặc tệp văn bản" className={`${round} text-[var(--brand-text)] hover:bg-[var(--brand-light)]`}>
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          </button>
          <textarea
            rows={1}
            value={text}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void send();
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.files[0];
              if (!pasted) return;
              e.preventDefault();
              void attach(pasted);
            }}
            placeholder="Nhập tin nhắn…"
            aria-label="Tin nhắn"
            className="block min-h-10 max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-[var(--text-primary)] outline-none [field-sizing:content] placeholder:text-[var(--text-muted)]"
          />
          <button type="submit" disabled={(!text.trim() && !file) || sending} aria-label="Gửi" title="Gửi" className={`${round} bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)]`}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </form>

      <AlertDialog isOpen={leaving} title="Huỷ kết bạn?" description={`Bạn và ${contact.name} sẽ không nhắn cho nhau được nữa cho đến khi kết bạn lại.`} confirmText="Huỷ kết bạn" onConfirm={unfriend} onClose={() => setLeaving(false)} />
      <AlertDialog isOpen={reporting !== null} title="Báo cáo tin nhắn này?" description="Admin sẽ xem được tin nhắn này để xử lý. Các tin khác trong cuộc trò chuyện vẫn riêng tư." confirmText="Báo cáo" onConfirm={report} onClose={() => setReporting(null)} />
    </section>
  );
}
