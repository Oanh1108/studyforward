"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Participant, Room } from 'livekit-client';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Info, MoreVertical, SendHorizontal, Smile, SmilePlus, Sticker } from 'lucide-react';
import { accepts, CHAT_MAX, CHAT_TOPIC, EMOJIS, REACTIONS, readPacket, STICKERS, writePacket, type ChatPacket, type StickerKey } from '@/lib/call/chat';
import { focusRing } from '../../dictation/PracticeParts';

export interface ChatMessage {
  id: number;
  from: string;
  name: string;
  mine: boolean;
  text: string;
  sticker?: StickerKey;
  at: number;
  /** Names the message across browsers: the sender the server vouches for, then the sender's own number for it. */
  mid: string;
  /** Who put which face on it. */
  reactions: Record<string, string[]>;
}

type Content = { text: string } | { sticker: StickerKey };

const reacted = (list: ChatMessage[], mid: string, emoji: string, who: string, on: boolean) =>
  list.map((m) => {
    if (m.mid !== mid) return m;
    const others = (m.reactions[emoji] ?? []).filter((x) => x !== who);
    return { ...m, reactions: { ...m.reactions, [emoji]: on ? [...others, who] : others } };
  });

const send = (room: Room, packet: ChatPacket, to?: string) =>
  room.localParticipant.publishData(writePacket(packet), { reliable: true, topic: CHAT_TOPIC, ...(to ? { destinationIdentities: [to] } : {}) });

/** The chat of one call. `ownerId` is the identity the call server gives the group's owner. */
export function useCallChat(ownerId: string, isOwner: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allowed, setAllowedState] = useState(true);
  const allowedNow = useRef(true);
  const nextId = useRef(0);

  const allow = (value: boolean) => {
    allowedNow.current = value;
    setAllowedState(value);
  };
  const add = (from: Participant, sent: { id: string; text?: string; sticker?: StickerKey }, mine: boolean) => {
    const message: ChatMessage = { id: ++nextId.current, from: from.identity, name: from.name || 'Học viên', mine, text: sent.text ?? '', sticker: sent.sticker, at: Date.now(), mid: `${from.identity}:${sent.id}`, reactions: {} };
    setMessages((list) => [...list, message].slice(-200));
  };

  /** A new call starts with an empty chat. */
  const reset = () => {
    setMessages([]);
    allow(true);
  };

  const receive = (room: Room, bytes: Uint8Array, from: Participant | undefined, topic: string | undefined) => {
    if (topic !== CHAT_TOPIC || !from) return;
    const packet = readPacket(bytes);
    if (!packet || !accepts(packet, from.identity === ownerId, allowedNow.current)) return;
    if (packet.type === 'chat') add(from, packet, false);
    else if (packet.type === 'react') setMessages((list) => reacted(list, packet.mid, packet.emoji, from.identity, packet.on));
    else if (packet.type === 'allow') allow(packet.value);
    else if (packet.type === 'hello' && isOwner) void send(room, { type: 'allow', value: allowedNow.current }, from.identity);
  };

  // someone arriving asks whether writing is off; the owner arriving says it is not
  const greet = (room: Room) => void send(room, isOwner ? { type: 'allow', value: true } : { type: 'hello' }).catch(() => {});

  const write = async (room: Room, content: Content): Promise<boolean> => {
    const clean = 'text' in content ? { text: content.text.trim().slice(0, CHAT_MAX) } : content;
    if (('text' in clean && !clean.text) || (!isOwner && !allowedNow.current)) return false;
    // the time keeps the number apart from one sent before the learner left and came back
    const sent = { id: `${Date.now().toString(36)}-${++nextId.current}`, ...clean };
    try {
      await send(room, { type: 'chat', ...sent });
    } catch {
      return false;
    }
    add(room.localParticipant, sent, true);
    return true;
  };

  /** Puts a face on a message, or takes it off again. */
  const react = async (room: Room, mid: string, emoji: string) => {
    if (!isOwner && !allowedNow.current) return;
    const me = room.localParticipant.identity;
    const on = !messages.find((m) => m.mid === mid)?.reactions[emoji]?.includes(me);
    try {
      await send(room, { type: 'react', mid, emoji, on });
    } catch {
      return;
    }
    setMessages((list) => reacted(list, mid, emoji, me, on));
  };

  const setAllowed = async (room: Room, value: boolean) => {
    if (!isOwner) return;
    try {
      await send(room, { type: 'allow', value });
      allow(value);
    } catch {
      /* the switch stays where it was */
    }
  };

  return { messages, allowed, reset, receive, greet, write, react, setAllowed };
}

const clock = (at: number) => new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** The owner's switch for the chat, behind the panel's menu so the messages get the room. */
export function ChatSettings({ allowed, onAllow }: { allowed: boolean; onAllow: (value: boolean) => void }) {
  return (
    // Escape shuts this menu only, not the whole chat behind it
    <Popover className="relative" onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Escape') e.stopPropagation(); }}>
      <PopoverButton aria-label="Tùy chọn tin nhắn" title="Tùy chọn tin nhắn" className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-white/10 ${focusRing}`}>
        <MoreVertical className="h-5 w-5" aria-hidden="true" />
      </PopoverButton>
      <PopoverPanel className="absolute right-0 top-full z-20 w-72 rounded-xl border border-white/30 bg-[#2d2e30] p-1 shadow-xl">
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-white/5">
          Cho phép người tham gia gửi tin nhắn
          <input type="checkbox" role="switch" checked={allowed} onChange={(e) => onAllow(e.target.checked)} className="peer sr-only" />
          <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-[#5f6368] after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#8ab4f8] peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-white" />
        </label>
      </PopoverPanel>
    </Popover>
  );
}

const round = `flex shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/10 disabled:cursor-default disabled:opacity-40 ${focusRing}`;

export function ChatPanel({ messages, myId, allowed, isOwner, onSend, onReact, onSeen }: {
  messages: ChatMessage[];
  myId: string;
  allowed: boolean;
  isOwner: boolean;
  onSend: (content: Content) => Promise<boolean>;
  onReact: (mid: string, emoji: string) => void;
  onSeen: (count: number) => void;
}) {
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const [tray, setTray] = useState<'emoji' | 'sticker' | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const seen = useCallback(() => onSeen(messages.at(-1)?.id ?? 0), [messages, onSeen]);
  useEffect(() => {
    seen();
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [seen]);
  const closed = !allowed && !isOwner;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft = text;
    if (!draft.trim() || closed) return;
    setText('');
    setTray(null);
    const sent = await onSend({ text: draft });
    setFailed(!sent);
    if (!sent) setText((now) => now || draft);
  };
  const stick = async (sticker: StickerKey) => {
    setTray(null);
    setFailed(!(await onSend({ sticker })));
  };
  // Escape shuts the open picker first, not the whole chat
  const escape = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || (!tray && !picking)) return;
    e.stopPropagation();
    setTray(null);
    setPicking(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4" onKeyDown={escape}>
      <p className="flex items-start gap-2 border-b border-white/30 pb-2 text-xs text-[#c4c7c5]">
        <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Tin nhắn không được lưu; người vào sau không thấy tin cũ.
      </p>
      {isOwner && !allowed && <p role="status" className="rounded-lg bg-white/5 px-3 py-2 text-xs text-[#fdd663]">Bạn đã tắt gửi tin của người tham gia.</p>}
      <ul aria-label="Tin nhắn" aria-live="polite" className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {messages.map((m, i) => {
          const before = messages[i - 1];
          const follows = before && before.from === m.from && m.at - before.at < 60_000;
          return (
            <li key={m.id} className={`group flex flex-col ${m.mine ? 'items-end' : 'items-start'} ${follows ? '' : 'pt-2'}`}>
              {!follows && (
                <p className="text-sm font-semibold">
                  {m.mine ? 'Bạn' : m.name} <span className="ml-1 text-xs font-normal text-[#9aa0a6]">{clock(m.at)}</span>
                </p>
              )}
              <div className={`mt-0.5 flex max-w-full items-center gap-1 ${m.mine ? 'flex-row-reverse' : ''}`}>
                {m.sticker ? (
                  <div className="flex w-28 flex-col items-center gap-1 rounded-2xl border border-white/30 bg-white/10 px-2 py-3 text-center">
                    <span className="text-5xl leading-none" aria-hidden="true">{STICKERS[m.sticker].art}</span>
                    <span className="text-xs font-bold">{STICKERS[m.sticker].label}</span>
                  </div>
                ) : (
                  <p className={`min-w-0 whitespace-pre-wrap break-words rounded-2xl border px-3 py-1.5 text-sm text-[#e3e3e3] ${m.mine ? 'border-[#8ab4f8]/80 bg-[#8ab4f8]/20' : 'border-white/30 bg-white/10'}`}>{m.text}</p>
                )}
                {(allowed || isOwner) && (
                  <button type="button" onClick={() => setPicking((now) => (now === m.mid ? null : m.mid))} aria-expanded={picking === m.mid} aria-label="Thả biểu cảm" title="Thả biểu cảm" className={`${round} h-7 w-7 text-[#9aa0a6] focus-visible:opacity-100 group-hover:opacity-100 md:opacity-0 ${picking === m.mid ? '!opacity-100' : ''}`}>
                    <SmilePlus className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {picking === m.mid && (
                <div role="group" aria-label="Chọn biểu cảm" className="mt-1 flex rounded-full border border-white/30 bg-[#2d2e30] p-0.5">
                  {REACTIONS.map((emoji) => (
                    <button key={emoji} type="button" onClick={() => { onReact(m.mid, emoji); setPicking(null); }} aria-label={`Thả ${emoji}`} className={`${round} h-9 w-9 text-lg`}>{emoji}</button>
                  ))}
                </div>
              )}
              <div className="mt-1 flex flex-wrap gap-1 empty:hidden">
                {Object.entries(m.reactions).filter(([, who]) => who.length > 0).map(([emoji, who]) => (
                  <button key={emoji} type="button" onClick={() => onReact(m.mid, emoji)} disabled={!allowed && !isOwner} aria-pressed={who.includes(myId)} aria-label={`${emoji} ${who.length}`} className={`flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-xs disabled:cursor-default ${focusRing} ${who.includes(myId) ? 'border-[#8ab4f8] bg-[#8ab4f8]/15' : 'border-white/30 bg-white/5'}`}>
                    {emoji} <span className="font-bold tabular-nums">{who.length}</span>
                  </button>
                ))}
              </div>
            </li>
          );
        })}
        <li aria-hidden="true"><div ref={end} /></li>
      </ul>
      {failed && <p role="alert" className="text-xs text-[#f28b82]">Chưa gửi được tin nhắn, hãy thử lại.</p>}
      {!closed && tray === 'emoji' && (
        <div role="group" aria-label="Chọn icon" className="grid grid-cols-8 rounded-2xl border border-white/30 bg-[#2d2e30] p-1">
          {EMOJIS.map((emoji) => (
            <button key={emoji} type="button" onClick={() => { setText((now) => (now + emoji).slice(0, CHAT_MAX)); input.current?.focus(); }} aria-label={`Chèn ${emoji}`} className={`${round} h-9 text-xl`}>{emoji}</button>
          ))}
        </div>
      )}
      {!closed && tray === 'sticker' && (
        <div role="group" aria-label="Chọn sticker" className="grid grid-cols-4 gap-1 rounded-2xl border border-white/30 bg-[#2d2e30] p-2">
          {(Object.keys(STICKERS) as StickerKey[]).map((key) => (
            <button key={key} type="button" onClick={() => void stick(key)} aria-label={`Gửi sticker ${STICKERS[key].label}`} className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-2 hover:bg-white/10 ${focusRing}`}>
              <span className="text-3xl leading-none" aria-hidden="true">{STICKERS[key].art}</span>
              <span className="text-center text-[11px] leading-tight">{STICKERS[key].label}</span>
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="flex items-center gap-1 rounded-full border border-white/30 bg-[#35363a] py-1 pl-2 pr-1">
        <button type="button" onClick={() => setTray((now) => (now === 'emoji' ? null : 'emoji'))} disabled={closed} aria-expanded={tray === 'emoji'} aria-label="Chèn icon" title="Chèn icon" className={`${round} h-9 w-9 ${tray === 'emoji' ? 'text-[#8ab4f8]' : 'text-[#c4c7c5]'}`}>
          <Smile className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setTray((now) => (now === 'sticker' ? null : 'sticker'))} disabled={closed} aria-expanded={tray === 'sticker'} aria-label="Gửi sticker" title="Gửi sticker" className={`${round} h-9 w-9 ${tray === 'sticker' ? 'text-[#8ab4f8]' : 'text-[#c4c7c5]'}`}>
          <Sticker className="h-5 w-5" aria-hidden="true" />
        </button>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} disabled={closed} maxLength={CHAT_MAX} aria-label="Nhập tin nhắn" placeholder={closed ? 'Trưởng nhóm đã tắt gửi tin' : 'Gửi tin nhắn'} className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-[#9aa0a6] disabled:opacity-60" />
        <button type="submit" disabled={closed || !text.trim()} aria-label="Gửi" title="Gửi" className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#8ab4f8] hover:bg-white/10 disabled:cursor-default disabled:text-[#5f6368] disabled:hover:bg-transparent ${focusRing}`}>
          <SendHorizontal className="h-5 w-5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
