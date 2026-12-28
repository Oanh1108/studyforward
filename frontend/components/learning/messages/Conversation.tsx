"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flag, Loader2, Paperclip, Reply, Send, Smile, UserMinus, UserPlus, X } from 'lucide-react';
import { stickerOf } from '@/lib/stickers';
import { messagingApi, type Contact, type Message } from '@/lib/messagingApi';
import { ACCEPTED_FILES, prepareFile, type OutgoingFile } from '@/lib/tutor/files';
import { agoLabel, mergeMessages } from '@/lib/messages';
import { useNow } from '@/lib/useNow';
import { useTypingPing } from '@/lib/useTypingPing';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { useT } from '@/lib/i18n/useT';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing } from '../dictation/PracticeParts';
import { MessageFileView } from './MessageFileView';
import { EmojiPanel, StickerArt } from './EmojiPanel';
import { ReplyBar, ReplyQuote, TypingDots } from './Bubbles';

const POLL_MS = 3000;
const round = `flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-default disabled:opacity-40 ${focusRing}`;

/** One chat, refreshed while it is on screen. Give it a `key` of the person, so another chat starts clean. */
export function Conversation({ contact, onBack, onChanged }: { contact: Contact; onBack: () => void; onChanged: () => void }) {
  const t = useT();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [readUpTo, setReadUpTo] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<OutgoingFile | null>(null);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState<number | null>(null);
  const [stranger, setStranger] = useState(!contact.friend && !contact.isAdmin);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [asked, setAsked] = useState(false);
  const [panel, setPanel] = useState(false);
  const [typing, setTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const now = useNow();
  const ping = useTypingPing(() => messagingApi.typingInThread(contact.id));
  const input = useRef<HTMLTextAreaElement>(null);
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
          setStranger(page.stranger);
          setRemaining(page.remaining);
          setTyping(page.typing);
          setFailed('');
          if (first) setHasMore(page.hasMore);
          // opening a chat, or receiving in it, changes the unread counts elsewhere
          if (first || page.messages.some((m) => !m.mine)) {
            window.dispatchEvent(new Event('messages:read'));
            changed.current();
          }
          first = false;
        } catch (e) {
          if (alive) setFailed(errorMessage(e, t('Chưa tải được tin nhắn.')));
        }
      }
      if (alive) timer = window.setTimeout(load, POLL_MS);
    };
    void load();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [contact.id, add, t]);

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
      toast.error(errorMessage(e, t('Chưa tải được tin cũ.')));
    }
  };

  const attach = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      setFile(await prepareFile(picked));
    } catch (e) {
      toast.error(errorMessage(e, t('Không đọc được tệp.')));
    }
  };

  /** `sticker` is sent alone and at once, leaving what is typed untouched. */
  const send = async (sticker?: string) => {
    const body = sticker ?? text.trim();
    const quoting = replyTo;
    if ((!body && !file) || sending) return;
    setSending(true);
    try {
      const sent = await messagingApi.send(contact.id, { ...(quoting ? { replyToId: quoting.id } : {}), ...(sticker ? { text: sticker } : { ...(body ? { text: body } : {}), ...(file ? { file: { name: file.name, mimeType: file.mimeType, data: file.data } } : {}) }) });
      follow.current = true;
      // do not move the poll cursor past messages that arrived while this one was on its way
      setMessages((old) => mergeMessages(old ?? [], [sent]));
      if (!sticker) {
        setText('');
        setFile(null);
      }
      setPanel(false);
      setReplyTo(null);
      setRemaining((left) => (left === null ? null : Math.max(0, left - 1)));
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa gửi được tin nhắn.')));
    } finally {
      setSending(false);
    }
  };

  const befriend = async () => {
    try {
      toast.success((await messagingApi.befriend(contact.id)).message);
      setAsked(true);
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa gửi được lời mời.')));
    }
  };

  const unfriend = async () => {
    try {
      await messagingApi.unfriend(contact.id);
      setLeaving(false);
      onBack();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa huỷ kết bạn được.')));
    }
  };

  const report = async () => {
    if (reporting === null) return;
    try {
      await messagingApi.report(reporting);
      setMessages((old) => (old ?? []).map((m) => (m.id === reporting ? { ...m, reported: true } : m)));
      toast.success(t('Đã gửi báo cáo cho admin.'));
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa báo cáo được.')));
    } finally {
      setReporting(null);
    }
  };

  const lastRead = [...(messages ?? [])].reverse().find((m) => m.mine && m.id <= readUpTo)?.id;
  const lastMine = [...(messages ?? [])].reverse().find((m) => m.mine)?.id;
  const quoteOf = (m: Message) => (m.replyTo ? <ReplyQuote name={m.replyTo.mine ? t('Bạn') : contact.name} text={m.replyTo.text} mine={m.mine} /> : null);

  return (
    <section aria-label={t('Trò chuyện với {name}', { name: contact.name })} className="flex h-full min-h-0 flex-1 flex-col bg-[#F6F7F9]">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-100 bg-white px-4">
        <button type="button" onClick={onBack} aria-label={t('Quay lại danh sách')} className={`${round} -ml-2 text-zinc-600 hover:bg-zinc-100 lg:hidden`}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="relative shrink-0">
          <Avatar name={contact.name} src={contact.avatar} className="h-10 w-10 text-sm" />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold text-zinc-900 sm:text-base">{contact.name}</h2>
          {contact.isAdmin && <p className="text-xs font-medium text-rose-600">{t('Hỗ trợ (admin)')}</p>}
          {stranger && <p className="text-xs text-zinc-500">{t('Từ cộng đồng · chưa là bạn bè')}</p>}
        </div>
        {stranger && (
          <button type="button" onClick={() => void befriend()} disabled={asked} className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] disabled:cursor-default disabled:opacity-60 ${focusRing}`}>
            <UserPlus className="h-4 w-4" aria-hidden="true" /> {asked ? t('Đã gửi lời mời') : t('Kết bạn')}
          </button>
        )}
        {contact.friend && !contact.isAdmin && (
          <button type="button" onClick={() => setLeaving(true)} aria-label={t('Huỷ kết bạn')} title={t('Huỷ kết bạn')} className={`${round} text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600`}>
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
        {messages === null && !failed && <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--text-muted)]" aria-label={t('Đang tải')} />}
        {messages?.length === 0 && <p className="py-10 text-center text-sm text-[var(--text-muted)]">{t('Chưa có tin nhắn. Gửi lời chào đầu tiên đi.')}</p>}
        {hasMore && (
          <button type="button" onClick={older} className={`mx-auto mb-3 block cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold text-[var(--brand-text)] hover:underline ${focusRing}`}>
            {t('Xem tin cũ hơn')}
          </button>
        )}
        <ol aria-live="polite" className="space-y-2">
          {messages?.map((m) => (
            <li key={m.id} className={`group flex items-end gap-1.5 ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[75%] flex-col gap-1 ${m.mine ? 'items-end' : 'items-start'}`}>
                {m.announcement && <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">{t('Thông báo từ admin')}</span>}
                {m.file && <MessageFileView file={m.file} />}
                {m.text && stickerOf(m.text) && <StickerArt sticker={stickerOf(m.text)!} />}
                {m.text && !stickerOf(m.text) && (
                  <p className={`whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-sm ${m.mine ? 'rounded-br-[6px] bg-gradient-to-br from-[#E11D48] to-[#BE123C] text-white shadow-xs' : 'rounded-bl-[6px] border border-zinc-200/65 bg-white text-zinc-900 shadow-2xs'}`}>{quoteOf(m)}{m.text}</p>
                )}
                <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                  {agoLabel(m.createdAt, now)}
                  {m.mine && m.id === lastMine ? (m.id <= readUpTo ? ` · ${t('Đã xem')}` : ` · ${t('Đã gửi')}`) : m.id === lastRead ? ` · ${t('Đã xem')}` : ''}
                  {!m.mine && m.reported ? ` · ${t('Đã báo cáo')}` : ''}
                </span>
              </div>
              {m.text && (
                <button type="button" onClick={() => { setReplyTo(m); input.current?.focus(); }} aria-label={m.mine ? t('Trả lời tin của bạn') : t('Trả lời {name}', { name: contact.name })} title={t('Trả lời')} className={`mb-5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-text)] focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${m.mine ? 'order-first' : ''} ${focusRing}`}>
                  <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              {!m.mine && !contact.isAdmin && !m.reported && (
                <button type="button" onClick={() => setReporting(m.id)} aria-label={t('Báo cáo tin nhắn')} title={t('Báo cáo tin nhắn này')} className={`mb-5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] opacity-0 transition-opacity hover:bg-[var(--bg-subtle)] hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${focusRing}`}>
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>

      {typing && <div className="px-4 pb-1"><TypingDots label={t('{name} đang nhắn tin…', { name: contact.name })} /></div>}

      {stranger && (
        <p role="status" className="border-t border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs text-[var(--text-secondary)]">
          {remaining === 0
            ? t('Bạn ấy chưa trả lời nên bạn tạm chưa gửi thêm được. Hãy đợi, hoặc kết bạn để nhắn tiếp thoải mái.')
            : t('Hai bạn chưa là bạn bè: bạn gửi được thêm {count} tin liên tiếp cho đến khi bạn ấy trả lời. Kết bạn để nhắn thoải mái.', { count: remaining ?? 0 })}
        </p>
      )}

      {/* the right padding keeps the send button clear of the floating tutor button */}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="relative px-4 pb-3 pt-1">
        {replyTo && <ReplyBar name={replyTo.mine ? t('chính bạn') : contact.name} text={replyTo.text || t('Tệp đính kèm')} onCancel={() => setReplyTo(null)} />}
        {panel && <EmojiPanel onClose={() => setPanel(false)} onSticker={(st) => void send(st)} onEmoji={(e) => { setText((prev) => prev + e); input.current?.focus(); }} />}
        {file && (
          <p className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-3 pr-1.5 text-xs font-semibold text-zinc-800 shadow-2xs">
            <span className="truncate">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} aria-label={t('Bỏ tệp {name}', { name: file.name })} className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:bg-zinc-100 ${focusRing}`}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </p>
        )}
        <div className="flex items-end gap-1.5 rounded-full border border-zinc-200/80 bg-white/95 p-1.5 shadow-md backdrop-blur-xl focus-within:border-rose-300">
          <input ref={fileInput} type="file" accept={ACCEPTED_FILES} className="hidden" data-testid="message-file" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" onClick={() => fileInput.current?.click()} aria-label={t('Đính kèm ảnh hoặc tệp')} title={t('Đính kèm ảnh, PDF hoặc tệp văn bản')} className={`${round} !h-9 !w-9 text-zinc-500 hover:bg-zinc-100 hover:text-rose-600`}>
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" data-emoji-toggle disabled={remaining === 0} onClick={() => setPanel((on) => !on)} aria-expanded={panel} aria-label={t('Emoji và nhãn dán')} title={t('Emoji và nhãn dán')} className={`${round} !h-9 !w-9 text-zinc-500 hover:bg-zinc-100 hover:text-rose-600`}>
            <Smile className="h-5 w-5" aria-hidden="true" />
          </button>
          <textarea
            ref={input}
            rows={1}
            value={text}
            maxLength={4000}
            onChange={(e) => { setText(e.target.value); if (e.target.value) ping(); }}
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
            placeholder={remaining === 0 ? t('Đợi bạn ấy trả lời…') : t('Nhập tin nhắn…')}
            disabled={remaining === 0}
            aria-label={t('Tin nhắn')}
            className="block min-h-9 max-h-28 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-zinc-900 outline-none [field-sizing:content] placeholder:text-zinc-400"
          />
          <button type="submit" disabled={(!text.trim() && !file) || sending || remaining === 0} aria-label={t('Gửi')} title={t('Gửi')} className={`${round} !h-9 !w-9 bg-rose-600 text-white hover:bg-rose-700`}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </form>

      <AlertDialog isOpen={leaving} title={t('Huỷ kết bạn?')} description={t('Bạn và {name} không còn là bạn bè. Hai bạn vẫn nhắn được, nhưng mỗi người chỉ gửi được vài tin liên tiếp cho đến khi người kia trả lời.', { name: contact.name })} confirmText={t('Huỷ kết bạn')} onConfirm={unfriend} onClose={() => setLeaving(false)} />
      <AlertDialog isOpen={reporting !== null} title={t('Báo cáo tin nhắn này?')} description={t('Admin sẽ xem được tin nhắn này để xử lý. Các tin khác trong cuộc trò chuyện vẫn riêng tư.')} confirmText={t('Báo cáo')} onConfirm={report} onClose={() => setReporting(null)} />
    </section>
  );
}
