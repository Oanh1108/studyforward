"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Loader2,
  MessageCircle,
  PanelRight,
  Paperclip,
  Pin,
  PinOff,
  Reply,
  Search,
  Send,
  Smile,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { messagingApi, type ReactionCount, type RoomMessage } from '@/lib/messagingApi';
import { ACCEPTED_FILES, prepareFile, type OutgoingFile } from '@/lib/tutor/files';
import { REACTIONS, stickerOf } from '@/lib/stickers';
import { clockLabel, dayDividerLabel, mergeMessages, sameDay } from '@/lib/messages';
import { useNow } from '@/lib/useNow';
import { useTypingPing } from '@/lib/useTypingPing';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing } from '../dictation/PracticeParts';
import { EmojiPanel, StickerArt } from '../messages/EmojiPanel';
import { MessageFileView } from '../messages/MessageFileView';
import { ReplyBar, ReplyQuote, TypingDots } from '../messages/Bubbles';
import { RoomInfoSidebar, type ActiveMember } from '../messages/RoomInfoSidebar';
import {
  UserProfilePopover,
  type FriendshipStatus,
  type MiniProfileUser,
  type PopoverAnchor,
} from '../messages/UserProfilePopover';

const POLL_MS = 3000;
const MAX = 500;

function bubbleRadius(mine: boolean, startsGroup: boolean, endsGroup: boolean): string {
  if (mine) {
    const tr = startsGroup ? 'rounded-tr-[20px]' : 'rounded-tr-[6px]';
    const br = endsGroup ? 'rounded-br-[20px]' : 'rounded-br-[6px]';
    return `rounded-l-[20px] ${tr} ${br}`;
  }
  const tl = startsGroup ? 'rounded-tl-[20px]' : 'rounded-tl-[6px]';
  const bl = endsGroup ? 'rounded-bl-[20px]' : 'rounded-bl-[6px]';
  return `rounded-r-[20px] ${tl} ${bl}`;
}

interface RoomChatProps {
  onBack: () => void;
  onMessage: (who: RoomMessage) => void;
  getFriendStatus?: (userId: number) => { status: FriendshipStatus; requestId?: number };
  onSendFriendRequest?: (userId: number) => void;
  onCancelFriendRequest?: (userId: number) => void;
  onAcceptFriendRequest?: (requestId: number, userId: number) => void;
  onDeclineFriendRequest?: (requestId: number, userId: number) => void;
}

export function RoomChat({
  onBack,
  onMessage,
  getFriendStatus,
  onSendFriendRequest,
  onCancelFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
}: RoomChatProps) {
  const { isAdmin } = useAuth();
  const t = useT();
  const [messages, setMessages] = useState<RoomMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<OutgoingFile | null>(null);
  const [sending, setSending] = useState(false);
  const [pinned, setPinned] = useState<RoomMessage | null>(null);
  const [pinHidden, setPinHidden] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [reactions, setReactions] = useState<Record<number, ReactionCount[]>>({});
  const [reacting, setReacting] = useState<number | null>(null);
  const [panel, setPanel] = useState(false);
  const [typing, setTyping] = useState<string[]>([]);
  const [replyTo, setReplyTo] = useState<RoomMessage | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profilePopover, setProfilePopover] = useState<{ user: MiniProfileUser; anchor: PopoverAnchor } | null>(null);

  const openProfile = (user: MiniProfileUser, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setProfilePopover({
      user,
      anchor: { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right },
    });
  };

  const now = useNow();
  const ping = useTypingPing(messagingApi.typingInRoom);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const oldest = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const newest = useRef(0);

  const add = useCallback((incoming: RoomMessage[]) => {
    setMessages((old) => mergeMessages(old ?? [], incoming));
    newest.current = Math.max(newest.current, ...incoming.map((m) => m.id), 0);
    oldest.current = Math.min(...incoming.map((m) => m.id), oldest.current || Infinity);
  }, []);

  const takeReactions = useCallback((page: { reactions: Record<number, ReactionCount[]>; reactionsFrom: number }) => {
    setReactions((old) => ({
      ...Object.fromEntries(Object.entries(old).filter(([id]) => Number(id) < page.reactionsFrom)),
      ...page.reactions,
    }));
  }, []);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    let first = true;
    const load = async () => {
      if (!document.hidden || first) {
        try {
          const page = await messagingApi.room(newest.current ? { after: newest.current, from: oldest.current || undefined } : {});
          if (!alive) return;
          add(page.messages);
          takeReactions(page);
          setTyping(page.typing);
          setPinned(page.pinned);
          if (first) setHasMore(page.hasMore);
          setFailed('');
          first = false;
        } catch (e) {
          if (alive) setFailed(errorMessage(e, t('Chưa tải được phòng trò chuyện.')));
        }
      }
      if (alive) timer = window.setTimeout(load, POLL_MS);
    };
    void load();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [add, takeReactions, t]);

  useEffect(() => {
    const el = list.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const older = async () => {
    const firstId = messages?.[0]?.id;
    if (!firstId) return;
    try {
      const page = await messagingApi.room({ before: firstId });
      follow.current = false;
      add(page.messages);
      takeReactions(page);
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

  const send = async (sticker?: string) => {
    const body = (sticker ?? text).trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    try {
      const sent = await messagingApi.say({
        ...(replyTo ? { replyToId: replyTo.id } : {}),
        ...(sticker
          ? { text: sticker }
          : {
              ...(body ? { text: body } : {}),
              ...(file ? { file: { name: file.name, mimeType: file.mimeType, data: file.data } } : {}),
            }),
      });
      follow.current = true;
      setReplyTo(null);
      setMessages((old) => mergeMessages(old ?? [], [sent]));
      if (!sticker) {
        setText('');
        setFile(null);
      }
      setPanel(false);
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa gửi được tin nhắn.')));
    } finally {
      setSending(false);
    }
  };

  const savePin = async () => {
    const body = draft.trim();
    if (!body) return;
    try {
      setPinned(await messagingApi.pin(body));
      setPinHidden(false);
      setEditing(false);
      toast.success(t('Đã cập nhật tin ghim'));
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa ghim được.')));
    }
  };

  const unpin = async () => {
    try {
      await messagingApi.unpin();
      setPinned(null);
      setEditing(false);
      toast.info(t('Đã gỡ tin ghim'));
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa gỡ ghim được.')));
    }
  };

  const react = async (id: number, emoji: string) => {
    setReacting(null);
    setReactions((old) => {
      const cur = old[id] ?? [];
      const had = cur.find((r) => r.mine);
      const without = cur.flatMap((r) => (r.mine ? (r.count > 1 ? [{ ...r, count: r.count - 1, mine: false }] : []) : [r]));
      if (had?.emoji === emoji) return { ...old, [id]: without };
      const same = without.find((r) => r.emoji === emoji);
      return {
        ...old,
        [id]: same
          ? without.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r))
          : [...without, { emoji, count: 1, mine: true }],
      };
    });
    try {
      await messagingApi.react(id, emoji);
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa thả được biểu tượng.')));
    }
  };

  const remove = async (id: number) => {
    try {
      await messagingApi.removeRoomMessage(id);
      setMessages((old) => (old ?? []).filter((m) => m.id !== id));
      toast.info(t('Đã thu hồi tin nhắn'));
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa thu hồi được tin nhắn.')));
    }
  };

  const needle = searchQuery.trim().toLocaleLowerCase('vi');
  const shownMessages = useMemo(() => {
    if (!messages) return null;
    if (!needle) return messages;
    return messages.filter((m) => m.text.toLocaleLowerCase('vi').includes(needle) || m.name.toLocaleLowerCase('vi').includes(needle));
  }, [messages, needle]);

  const sharedFiles = useMemo(
    () => (messages ?? []).flatMap((m) => (m.file ? [{ id: m.id, file: m.file }] : [])).reverse(),
    [messages],
  );

  const members = useMemo<ActiveMember[]>(() => {
    const map = new Map<number, ActiveMember & { lastAt: number }>();
    const cutoff = now.getTime() - 15 * 60_000;
    for (const m of messages ?? []) {
      const ts = new Date(m.createdAt).getTime() || 0;
      const prev = map.get(m.userId);
      const latest = Math.max(prev?.lastAt ?? 0, ts);
      map.set(m.userId, {
        userId: m.userId,
        name: m.name,
        avatar: m.avatar,
        isAdmin: m.isAdmin,
        mine: m.mine,
        currentLevel: m.currentLevel || prev?.currentLevel,
        goal: m.goal ?? prev?.goal,
        streakDays: m.streakDays ?? prev?.streakDays,
        xpPoints: m.xpPoints ?? prev?.xpPoints,
        online: m.mine || latest >= cutoff,
        lastAt: latest,
      });
    }
    return [...map.values()].map(({ lastAt: _lastAt, ...rest }) => rest);
  }, [messages, now]);

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      <section aria-label={t('Trò chuyện chung')} className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[#F6F7F9]">
        {/* Header phẳng liền mạch */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-100 bg-white px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('Quay lại danh sách')}
            className={`-ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100 lg:hidden ${focusRing}`}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-zinc-900 sm:text-base">{t('Phòng chat chung')}</h2>
            <p className="flex items-center gap-1.5 truncate text-xs text-zinc-500">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>{t('{count} thành viên đang hoạt động · Ai cũng nhắn được', { count: Math.max(1, members.length) })}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSearching((v) => !v);
                setSearchQuery('');
              }}
              aria-pressed={searching}
              aria-label={t('Tìm tin nhắn')}
              title={t('Tìm tin nhắn')}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
                searching ? 'bg-rose-50 text-rose-600' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
              } ${focusRing}`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setDraft(pinned?.text ?? '');
                  setEditing(true);
                }}
                aria-label={t('Sửa tin ghim')}
                title={t('Sửa tin ghim')}
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  editing ? 'bg-amber-50 text-amber-600' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                } ${focusRing}`}
              >
                <Pin className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowInfo((v) => !v)}
              aria-pressed={showInfo}
              aria-label={t('Mở hoặc đóng cột thông tin')}
              title={t('Thông tin phòng')}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
                showInfo ? 'bg-rose-50 text-rose-600' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
              } ${focusRing}`}
            >
              <PanelRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Thanh tìm kiếm tin nhắn trong phòng */}
        {searching && (
          <div className="flex items-center gap-2 border-b border-zinc-100 bg-white px-4 py-2">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Tìm nội dung hoặc tên người gửi...')}
              className="min-w-0 flex-1 bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
            />
            <button
              type="button"
              onClick={() => {
                setSearching(false);
                setSearchQuery('');
              }}
              aria-label={t('Đóng tìm kiếm')}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Thanh tin ghim mỏng 1 dòng */}
        {pinned && !pinHidden && !editing && (
          <aside aria-label={t('Tin ghim')} className="flex items-center gap-2.5 border-b border-amber-100/70 bg-amber-50/70 px-4 py-2 text-xs">
            <Pin className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-zinc-800">
              <span className="font-bold text-amber-700">{t('Ghim từ {name}:', { name: pinned.name })} </span>
              {pinned.text}
            </p>
            <button
              type="button"
              onClick={() => setPinHidden(true)}
              aria-label={t('Ẩn thanh tin ghim')}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-amber-700/70 hover:bg-amber-100 hover:text-amber-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </aside>
        )}

        {/* Luồng tin nhắn */}
        <div
          ref={list}
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
        >
          {failed && <p role="alert" className="text-center text-xs font-semibold text-rose-600">{failed}</p>}
          {shownMessages === null && !failed && (
            <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-zinc-400" aria-label={t('Đang tải')} />
          )}
          {shownMessages?.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <MessageCircle className="h-7 w-7" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  {needle ? t('Không tìm thấy tin nhắn phù hợp') : t('Chưa ai nói gì')}
                </p>
                {!needle && <p className="mt-1 text-xs text-zinc-500">{t('Bạn có thể là người mở đầu cho cả phòng.')}</p>}
              </div>
            </div>
          )}
          {hasMore && !needle && (
            <button
              type="button"
              onClick={older}
              className={`mx-auto mb-3 block cursor-pointer rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-rose-600 shadow-2xs hover:bg-zinc-50 ${focusRing}`}
            >
              {t('Xem tin cũ hơn')}
            </button>
          )}
          <ol aria-live="polite">
            {shownMessages?.map((m, i) => {
              const before = shownMessages[i - 1];
              const after = shownMessages[i + 1];
              const showDate = !before || !sameDay(before.createdAt, m.createdAt);
              const apart = (x?: RoomMessage) =>
                !x ||
                x.userId !== m.userId ||
                !sameDay(x.createdAt, m.createdAt) ||
                Math.abs(new Date(m.createdAt).getTime() - new Date(x.createdAt).getTime()) > 10 * 60_000;
              const startsGroup = apart(before);
              const endsGroup = apart(after);
              const sticker = stickerOf(m.text);
              const tool = `flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/90 text-zinc-500 shadow-2xs opacity-0 transition-all hover:bg-white hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${focusRing}`;
              const friendInfo = getFriendStatus?.(m.userId) ?? { status: 'none' as FriendshipStatus };
              const memberMeta = members.find((mb) => mb.userId === m.userId);
              const profileTarget: MiniProfileUser = {
                userId: m.userId,
                name: m.name,
                avatar: m.avatar,
                isAdmin: m.isAdmin,
                online: memberMeta?.online ?? false,
                currentLevel: m.currentLevel || memberMeta?.currentLevel,
                goal: m.goal ?? memberMeta?.goal,
                streakDays: m.streakDays ?? memberMeta?.streakDays,
                xpPoints: m.xpPoints ?? memberMeta?.xpPoints,
              };

              return (
                <li key={m.id} className={startsGroup ? 'mt-2.5 first:mt-0' : 'mt-0.5'}>
                  {showDate && (
                    <div className="my-3 flex items-center justify-center">
                      <span className="rounded-full bg-zinc-200/70 px-3 py-0.5 text-[11px] font-semibold text-zinc-600">
                        {dayDividerLabel(m.createdAt, now)}
                      </span>
                    </div>
                  )}
                  <div className={`group flex items-end gap-2 ${m.mine ? 'flex-row-reverse' : ''}`}>
                    {!m.mine && (
                      <div className="w-8 shrink-0">
                        {endsGroup && (
                          <button
                            type="button"
                            onClick={(e) => openProfile(profileTarget, e.currentTarget)}
                            aria-label={t('Xem thông tin của {name}', { name: m.name })}
                            className={`cursor-pointer rounded-full transition-transform hover:scale-105 ${focusRing}`}
                          >
                            <Avatar name={m.name} src={m.avatar} className="h-8 w-8 text-xs" />
                          </button>
                        )}
                      </div>
                    )}
                    <div className={`flex min-w-0 max-w-[75%] flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
                      {startsGroup && !m.mine && (
                        <div className="mb-0.5 flex flex-wrap items-center gap-1.5 px-1 text-xs font-semibold text-zinc-600">
                          <button
                            type="button"
                            onClick={(e) => openProfile(profileTarget, e.currentTarget)}
                            className={`cursor-pointer text-left font-semibold text-zinc-700 hover:text-zinc-950 hover:underline ${focusRing}`}
                          >
                            {m.name}
                          </button>
                          {m.isAdmin && (
                            <span className="rounded-full bg-rose-100 px-1.5 py-px text-[10px] font-bold text-rose-700">
                              Admin
                            </span>
                          )}
                          {!isAdmin && !m.isAdmin && friendInfo.status === 'none' && onSendFriendRequest && (
                            <button
                              type="button"
                              onClick={() => onSendFriendRequest(m.userId)}
                              className={`cursor-pointer text-[11px] font-semibold text-rose-500 hover:underline ${focusRing}`}
                            >
                              {t('+ Kết bạn')}
                            </button>
                          )}
                          {!isAdmin && !m.isAdmin && friendInfo.status === 'pending_received' && friendInfo.requestId && onAcceptFriendRequest && (
                            <button
                              type="button"
                              onClick={() => onAcceptFriendRequest(friendInfo.requestId!, m.userId)}
                              className={`cursor-pointer rounded-full bg-emerald-50 px-2 py-px text-[10px] font-bold text-emerald-700 transition-colors hover:bg-emerald-100 ${focusRing}`}
                            >
                              {t('Chấp nhận kết bạn')}
                            </button>
                          )}
                        </div>
                      )}
                      <div className={`relative flex max-w-full items-center gap-1.5 ${m.mine ? 'flex-row-reverse' : ''}`}>
                        {sticker ? (
                          <StickerArt sticker={sticker} />
                        ) : (
                          <div
                            className={`min-w-0 max-w-full space-y-1.5 px-3 py-1.5 text-sm ${bubbleRadius(m.mine, startsGroup, endsGroup)} ${
                              m.mine
                                ? 'bg-gradient-to-br from-[#E11D48] to-[#BE123C] text-white shadow-xs'
                                : 'border border-zinc-200/65 bg-white text-zinc-900 shadow-2xs'
                            }`}
                          >
                            {m.replyTo && (
                              <ReplyQuote
                                name={m.replyTo.name}
                                text={stickerOf(m.replyTo.text) ? t('Nhãn dán') : m.replyTo.text || t('Tệp đính kèm')}
                                mine={m.mine}
                              />
                            )}
                            {m.file && <MessageFileView file={m.file} />}
                            {m.text && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>}
                          </div>
                        )}

                        {/* Thanh action nổi khi hover */}
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void react(m.id, '❤️')}
                            aria-label={t('Thả tim')}
                            title={t('Thả tim ❤️')}
                            className={tool}
                          >
                            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setReacting((id) => (id === m.id ? null : m.id))}
                            aria-label={t('Thả biểu tượng')}
                            aria-expanded={reacting === m.id}
                            title={t('Biểu tượng khác')}
                            className={`${tool} ${reacting === m.id ? '!opacity-100' : ''}`}
                          >
                            <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTo(m);
                              input.current?.focus();
                            }}
                            aria-label={t('Trả lời {name}', { name: m.name })}
                            title={t('Trả lời')}
                            className={tool}
                          >
                            <Reply className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {!m.mine && (
                            <button
                              type="button"
                              onClick={() => onMessage(m)}
                              aria-label={t('Nhắn riêng cho {name}', { name: m.name })}
                              title={t('Nhắn riêng')}
                              className={tool}
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {(isAdmin || m.mine) && (
                            <button
                              type="button"
                              onClick={() => void remove(m.id)}
                              aria-label={t('Thu hồi tin nhắn')}
                              title={t('Thu hồi')}
                              className={`${tool} hover:!text-rose-600`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </span>

                        {reacting === m.id && (
                          <div
                            role="group"
                            aria-label={t('Chọn biểu tượng')}
                            className={`absolute bottom-full z-10 mb-1 flex gap-0.5 rounded-full border border-zinc-200 bg-white p-1 shadow-lg ${
                              m.mine ? 'right-0' : 'left-0'
                            }`}
                          >
                            {REACTIONS.map((e) => (
                              <button
                                key={e}
                                type="button"
                                onClick={() => void react(m.id, e)}
                                aria-label={t('Thả {emoji}', { emoji: e })}
                                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-lg hover:scale-110 hover:bg-zinc-100 ${focusRing}`}
                              >
                                {e}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {(!!reactions[m.id]?.length || endsGroup) && (
                        <div className={`mt-1 flex flex-wrap items-center gap-2 px-1 ${m.mine ? 'flex-row-reverse' : ''}`}>
                          {!!reactions[m.id]?.length && (
                            <div className="flex flex-wrap gap-1">
                              {(reactions[m.id] ?? []).map((r) => (
                                <button
                                  key={r.emoji}
                                  type="button"
                                  onClick={() => void react(m.id, r.emoji)}
                                  aria-pressed={r.mine}
                                  aria-label={`${r.emoji} ${r.count}`}
                                  className={`inline-flex min-h-5 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[11px] font-bold shadow-2xs ${
                                    r.mine
                                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                                  } ${focusRing}`}
                                >
                                  <span>{r.emoji}</span>
                                  <span className="tabular-nums">{r.count}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {endsGroup && (
                            <span
                              title={new Date(m.createdAt).toLocaleString('vi-VN')}
                              className="text-[11px] tabular-nums text-zinc-400"
                            >
                              {clockLabel(m.createdAt, now)}
                              {m.mine && i === shownMessages.length - 1 ? ` · ${t('Đã gửi')}` : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {typing.length > 0 && (
          <div className="px-4 pb-1">
            <TypingDots label={t('{names} đang nhắn tin…', { names: typing.join(', ') })} />
          </div>
        )}

        {/* Thanh soạn thảo nổi */}
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="relative px-4 pb-3 pt-1">
          {replyTo && (
            <ReplyBar
              name={replyTo.name}
              text={stickerOf(replyTo.text) ? t('Nhãn dán') : replyTo.text || t('Tệp đính kèm')}
              onCancel={() => setReplyTo(null)}
            />
          )}
          {panel && (
            <EmojiPanel
              onClose={() => setPanel(false)}
              onSticker={(st) => void send(st)}
              onEmoji={(e) => {
                setText((prev) => prev + e);
                input.current?.focus();
              }}
            />
          )}
          {file && (
            <p className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-3 pr-1.5 text-xs font-semibold text-zinc-800 shadow-2xs">
              <span className="truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label={t('Bỏ tệp {name}', { name: file.name })}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:bg-zinc-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </p>
          )}
          <div className="flex items-end gap-1.5 rounded-full border border-zinc-200/80 bg-white/95 p-1.5 shadow-md backdrop-blur-xl focus-within:border-rose-300">
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_FILES}
              className="hidden"
              data-testid="room-file"
              onChange={(e) => {
                void attach(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              aria-label={t('Đính kèm ảnh hoặc tệp')}
              title={t('Đính kèm ảnh hoặc tệp')}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-rose-600 ${focusRing}`}
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-emoji-toggle
              onClick={() => setPanel((on) => !on)}
              aria-expanded={panel}
              aria-label={t('Emoji và nhãn dán')}
              title={t('Emoji và nhãn dán')}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-rose-600 ${focusRing}`}
            >
              <Smile className="h-5 w-5" aria-hidden="true" />
            </button>
            <textarea
              ref={input}
              rows={1}
              value={text}
              maxLength={MAX}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) ping();
              }}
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
              placeholder={t('Trò chuyện với mọi người trong phòng...')}
              aria-label={t('Tin nhắn cho cả phòng')}
              className="block min-h-9 max-h-28 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-zinc-900 outline-none [field-sizing:content] placeholder:text-zinc-400"
            />
            <button
              type="submit"
              disabled={(!text.trim() && !file) || sending}
              aria-label={t('Gửi')}
              title={t('Gửi')}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition-colors hover:bg-rose-700 disabled:cursor-default disabled:opacity-40 ${focusRing}`}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </form>
      </section>

      {/* Cột thông tin bên phải */}
      {showInfo && (() => {
        const sidebarNode = (
          <RoomInfoSidebar
            title={t('Phòng chat chung')}
            subtitle={t('Cả cộng đồng, không cần kết bạn')}
            isRoom
            muted={muted}
            saved={saved}
            onToggleMute={() => setMuted((v) => !v)}
            onToggleSave={() => setSaved((v) => !v)}
            sharedFiles={sharedFiles}
            members={members}
            hideFriendActions={isAdmin}
            getFriendStatus={getFriendStatus}
            onSendFriendRequest={onSendFriendRequest}
            onCancelFriendRequest={onCancelFriendRequest}
            onAcceptFriendRequest={onAcceptFriendRequest}
            onMessageMember={(member) => {
              setShowInfo(false);
              onMessage({
                id: 0,
                userId: member.userId,
                name: member.name,
                avatar: member.avatar,
                isAdmin: member.isAdmin,
                mine: false,
                text: '',
                file: null,
                createdAt: '',
                replyTo: null,
              });
            }}
            onSelectMember={(member, anchor) => {
              setProfilePopover({
                user: {
                  userId: member.userId,
                  name: member.name,
                  avatar: member.avatar,
                  isAdmin: member.isAdmin,
                  online: member.online,
                  currentLevel: member.currentLevel,
                  goal: member.goal,
                  streakDays: member.streakDays,
                  xpPoints: member.xpPoints,
                },
                anchor,
              });
            }}
            onClose={() => setShowInfo(false)}
          />
        );
        return (
          <>
            <div className="hidden lg:block">{sidebarNode}</div>
            <div
              className="fixed inset-0 z-40 flex justify-end bg-black/30 backdrop-blur-[1px] lg:hidden"
              onClick={() => setShowInfo(false)}
            >
              <div className="h-full" onClick={(e) => e.stopPropagation()}>
                {sidebarNode}
              </div>
            </div>
          </>
        );
      })()}

      {/* Popover thông tin nhanh thành viên */}
      {profilePopover && (() => {
        const info = getFriendStatus?.(profilePopover.user.userId) ?? { status: 'none' as FriendshipStatus };
        return (
          <UserProfilePopover
            user={profilePopover.user}
            anchor={profilePopover.anchor}
            status={info.status}
            requestId={info.requestId}
            hideFriendActions={isAdmin}
            onSendFriendRequest={(id) => onSendFriendRequest?.(id)}
            onCancelFriendRequest={(id) => onCancelFriendRequest?.(id)}
            onAcceptFriendRequest={(reqId, uid) => onAcceptFriendRequest?.(reqId, uid)}
            onDeclineFriendRequest={(reqId, uid) => onDeclineFriendRequest?.(reqId, uid)}
            onMessage={(u) =>
              onMessage({
                id: 0,
                userId: u.userId,
                name: u.name,
                avatar: u.avatar,
                isAdmin: u.isAdmin,
                mine: false,
                text: '',
                file: null,
                createdAt: '',
                replyTo: null,
              })
            }
            onClose={() => setProfilePopover(null)}
          />
        );
      })()}

      {/* Modal chỉnh sửa tin ghim */}
      {isAdmin && editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('Chỉnh sửa tin ghim')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setEditing(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void savePin();
            }}
            className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{t('Tin ghim phòng chat')}</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label={t('Đóng')}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={500}
              rows={3}
              autoFocus
              placeholder={t('Chào mừng mọi người! Quy tắc của phòng...')}
              className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-rose-400 focus:bg-white"
            />
            <div className="flex items-center justify-end gap-2">
              {pinned && (
                <button
                  type="button"
                  onClick={() => void unpin()}
                  className="mr-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                >
                  <PinOff className="h-3.5 w-3.5" aria-hidden="true" /> {t('Gỡ ghim')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-9 cursor-pointer rounded-full px-4 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                {t('Hủy')}
              </button>
              <button
                type="submit"
                disabled={!draft.trim()}
                className="h-9 cursor-pointer rounded-full bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {t('Lưu tin ghim')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
