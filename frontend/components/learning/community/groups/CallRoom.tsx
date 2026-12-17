"use client";

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Participant, Room } from 'livekit-client';
import { Check, Copy, Info, Loader2, Maximize2, MessageSquare, Mic, MicOff, Minimize2, MonitorUp, Phone, Users, Video, VideoOff, X } from 'lucide-react';
import { studyGroupsApi } from '@/lib/studyGroupsApi';
import { stopCamera } from '@/lib/focus/camera';
import { groupLink } from '@/lib/focus/invite';
import type { OnCall } from '@/lib/studyGroupRoster';
import { focusRing, primaryButton } from '../../dictation/PracticeParts';
import { ChatPanel, ChatSettings, useCallChat } from './CallChat';

// the call keeps Google Meet's dark stage in both themes
const control = `flex h-12 cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-50 ${focusRing}`;
const plain = 'w-12 bg-[#3c4043] hover:bg-[#4a4e51]';
// switched off is a soft red; only leaving is solid red
const off = 'w-12 bg-[#ea4335]/20 hover:bg-[#ea4335]/30 !text-[#f28b82]';
// the side panel is dark too: the group's own cards take these colours instead of the page's
const darkPanel = {
  '--bg-card': '#28292c',
  '--bg-subtle': '#35363a',
  '--bg-muted': '#44474a',
  '--border': '#5f6368',
  '--text-primary': '#e3e3e3',
  '--text-secondary': '#c4c7c5',
  '--text-muted': '#9aa0a6',
  '--brand-text': '#8ab4f8',
} as React.CSSProperties;
const icon = `relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/10 ${focusRing}`;

type Kit = typeof import('livekit-client');

/** One picture in the call: a person's camera (else their initial) with their voice, or the screen they present. */
function Tile({ kit, person, mine, version, screen = false, className = '' }: { kit: Kit; person: Participant; mine: boolean; version: number; screen?: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const source = person.getTrackPublication(screen ? kit.Track.Source.ScreenShare : kit.Track.Source.Camera);
  const picture = source && !source.isMuted ? source.track : undefined;
  const voice = mine || screen ? undefined : person.getTrackPublication(kit.Track.Source.Microphone)?.track;
  const muted = !screen && !person.isMicrophoneEnabled;
  const name = person.name || 'Học viên';

  useEffect(() => {
    const el = video.current;
    if (!picture || !el) return;
    picture.attach(el);
    return () => void picture.detach(el);
  }, [picture, version]);
  useEffect(() => {
    const el = audio.current;
    if (!voice || !el) return;
    voice.attach(el);
    return () => void voice.detach(el);
  }, [voice]);

  return (
    <li className={`relative min-h-36 overflow-hidden rounded-xl bg-[#3c4043] text-white ${!screen && person.isSpeaking ? 'ring-[3px] ring-inset ring-[#8ab4f8]' : ''} ${className}`}>
      {picture ? (
        <video ref={video} autoPlay playsInline muted className={`absolute inset-0 h-full w-full ${screen ? 'bg-black object-contain' : 'object-cover'} ${mine && !screen ? '-scale-x-100' : ''}`} />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#00897b] text-3xl font-semibold">{name.trim().charAt(0).toUpperCase()}</span>
        </div>
      )}
      {!mine && !screen && <audio ref={audio} autoPlay />}
      <p className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-md bg-black/45 px-2 py-1 text-sm font-semibold">
        {muted && <MicOff className="h-3.5 w-3.5 shrink-0 text-[#f28b82]" aria-label="Đang tắt mic" />}
        <span className="truncate">{name}{mine ? ' (bạn)' : ''}{screen ? ' · đang trình bày' : ''}</span>
      </p>
    </li>
  );
}

function Clock() {
  const read = () => new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const [time, setTime] = useState(read);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(read()), 5_000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{time}</span>;
}

/** For someone alone in the call: who to bring in, one click away. */
function Invite({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = window.setTimeout(() => setState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);
  if (hidden) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(groupLink(window.location.origin, code));
      setState('copied');
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="absolute left-3 top-3 flex flex-col items-start gap-1 text-white">
      <div title="Chưa có ai khác ở đây" className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/60 p-1">
        <button type="button" onClick={() => void copy()} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold hover:bg-white/10 ${focusRing}`}>
          {state === 'copied' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          <span aria-live="polite">{state === 'copied' ? 'Đã sao chép' : 'Sao chép link mời'}</span>
        </button>
        <button type="button" onClick={() => setHidden(true)} aria-label="Ẩn lời mời" title="Ẩn lời mời" className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white ${focusRing}`}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      {state === 'failed' && <p role="alert" className="rounded-md bg-black/60 px-2 py-0.5 text-xs text-[#f28b82]">Không chép được. Lấy link ở mục Thông tin cuộc gọi.</p>}
    </div>
  );
}

/** The group's live video call. Nothing is turned on until the learner joins and presses the button for it. */
export function CallRoom({ groupId, code, name, info, people, waiting, ownerId, isOwner, note }: { groupId: number; code: string; name: string; info: ReactNode; people: (onCall: OnCall[]) => ReactNode; waiting: number; ownerId: string; isOwner: boolean; note?: ReactNode }) {
  const chat = useCallChat(ownerId, isOwner);
  // the newest message already on screen; anything after it from someone else is unread
  const [seen, setSeen] = useState(0);
  const [state, setState] = useState<'out' | 'joining' | 'in'>('out');
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [room, setRoom] = useState<{ room: Room; kit: Kit } | null>(null);
  const current = useRef<Room | null>(null);
  // leaving the page hangs up, also while still connecting
  const attempt = useRef(0);
  // the call opens over the whole window; the learner may shrink it back into the page
  const [full, setFull] = useState(false);
  const [panel, setPanel] = useState<'info' | 'people' | 'chat' | null>(null);
  const [prefMic, setPrefMic] = useState(false);
  const [prefCam, setPrefCam] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const covering = state === 'in' && full;

  useEffect(() => {
    if (state !== 'in') {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [state]);

  const elapsedLabel = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (!covering) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    root.dataset.hideFloatingChat = 'true';
    stage.current?.focus();
    return () => {
      root.style.overflow = before;
      delete root.dataset.hideFloatingChat;
    };
  }, [covering]);

  useEffect(
    () => () => {
      attempt.current++;
      void current.current?.disconnect();
    },
    [groupId],
  );

  const hangUp = () => {
    attempt.current++;
    void current.current?.disconnect();
    current.current = null;
    setRoom(null);
    setState('out');
  };

  const join = async () => {
    const mine = ++attempt.current;
    setState('joining');
    setPanel(null);
    chat.reset();
    setError(null);
    try {
      const [{ url, token }, kit] = await Promise.all([studyGroupsApi.callPass(groupId), import('livekit-client')]);
      const next = new kit.Room({ adaptiveStream: true, dynacast: true });
      const redraw = () => setVersion((v) => v + 1);
      const { RoomEvent: on } = kit;
      for (const event of [on.ParticipantConnected, on.ParticipantDisconnected, on.TrackSubscribed, on.TrackUnsubscribed, on.TrackMuted, on.TrackUnmuted, on.LocalTrackPublished, on.LocalTrackUnpublished, on.ActiveSpeakersChanged]) {
        next.on(event, redraw);
      }
      next.on(on.DataReceived, (bytes, from, _kind, topic) => chat.receive(next, bytes, from, topic));
      next.on(on.Disconnected, () => {
        if (current.current !== next) return;
        current.current = null;
        setRoom(null);
        setState('out');
        setError('Cuộc gọi đã ngắt.');
      });
      await next.connect(url, token);
      if (mine !== attempt.current) return void next.disconnect();
      // the silent stills camera would fight the call for the same device
      stopCamera();
      if (prefMic) await next.localParticipant.setMicrophoneEnabled(true).catch(() => {});
      if (prefCam) await next.localParticipant.setCameraEnabled(true).catch(() => {});
      current.current = next;
      setRoom({ room: next, kit });
      setState('in');
      chat.greet(next);
    } catch (err) {
      if (mine !== attempt.current) return;
      setState('out');
      setError(err instanceof Error && err.message ? err.message : 'Không vào được cuộc gọi.');
    }
  };

  const toggle = async (what: 'mic' | 'camera' | 'screen') => {
    const me = current.current?.localParticipant;
    if (!me) return;
    setError(null);
    try {
      if (what === 'mic') await me.setMicrophoneEnabled(!me.isMicrophoneEnabled);
      else if (what === 'camera') await me.setCameraEnabled(!me.isCameraEnabled);
      else await me.setScreenShareEnabled(!me.isScreenShareEnabled);
      // browsers that hold sound back let it start on a click
      await current.current?.startAudio();
    } catch (err) {
      // closing the browser's screen picker is an answer, not a fault
      if (!(what === 'screen' && err instanceof Error && err.name === 'NotAllowedError')) {
        setError(what === 'screen' ? 'Không trình bày được màn hình.' : `Không mở được ${what === 'mic' ? 'mic' : 'camera'}. Hãy kiểm tra quyền trong trình duyệt.`);
      }
    }
    setVersion((v) => v + 1);
  };

  if (state !== 'in' || !room) {
    return (
      <div className="flex min-h-[420px] flex-col justify-between overflow-hidden rounded-3xl bg-zinc-950 p-5 text-white shadow-sm">
        {/* Thanh trạng thái trên cùng */}
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-zinc-400" aria-hidden="true" />
            Chế độ chờ
          </span>
          <span className="text-xs font-semibold tabular-nums text-white/50">00:00</span>
        </div>

        {/* Khu vực chờ ở giữa */}
        <div className="mx-auto my-8 flex max-w-md flex-col items-center gap-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-rose-400">
            <Video className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold text-white">Sẵn sàng vào cuộc gọi nhóm</h2>
          <p className="text-xs leading-relaxed text-white/60">
            Mic và camera được tắt mặc định. Bạn có thể bật trước bên dưới hoặc điều chỉnh sau khi vào phòng.
          </p>
          {error && <p role="alert" className="text-xs font-semibold text-rose-400">{error}</p>}
          {note && <p className="mt-1 text-xs text-white/45">{note}</p>}
        </div>

        {/* Thanh điều khiển kính mờ nổi ở đáy */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setPrefMic((v) => !v)}
              aria-pressed={prefMic}
              aria-label={prefMic ? 'Tắt mic' : 'Bật mic'}
              title={prefMic ? 'Tắt mic' : 'Bật mic'}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                prefMic ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              } ${focusRing}`}
            >
              {prefMic ? <Mic className="h-4 w-4" aria-hidden="true" /> : <MicOff className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => setPrefCam((v) => !v)}
              aria-pressed={prefCam}
              aria-label={prefCam ? 'Tắt camera' : 'Bật camera'}
              title={prefCam ? 'Tắt camera' : 'Bật camera'}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                prefCam ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              } ${focusRing}`}
            >
              {prefCam ? <Video className="h-4 w-4" aria-hidden="true" /> : <VideoOff className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => void join()}
              disabled={state === 'joining'}
              className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-zinc-950 transition-colors hover:bg-white/90 disabled:opacity-50 ${focusRing}`}
            >
              {state === 'joining' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{state === 'joining' ? 'Đang kết nối...' : 'Vào cuộc gọi'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const me = room.room.localParticipant;
  const everyone: Participant[] = [me, ...room.room.remoteParticipants.values()];
  const presenting = everyone.filter((p) => p.getTrackPublication(room.kit.Track.Source.ScreenShare)?.track);
  const canPresent = typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  const columns = everyone.length === 1 ? 'grid-cols-1' : everyone.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : everyone.length <= 4 ? 'grid-cols-2' : everyone.length <= 9 ? 'grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4';
  const tileOf = (p: Participant, screen = false) => (
    <Tile key={`${p.identity}${screen ? ':screen' : ''}`} kit={room.kit} person={p} mine={p === me} version={version} screen={screen} />
  );

  const pictures = presenting.length > 0 ? (
    <div className="flex h-full min-h-0 flex-col gap-3 lg:flex-row">
      <ul className="grid min-h-0 flex-[3] auto-rows-fr grid-cols-1 gap-3">{presenting.map((p) => tileOf(p, true))}</ul>
      <ul className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto lg:max-w-64 lg:auto-rows-[11rem] lg:grid-cols-1 lg:content-start">{everyone.map((p) => tileOf(p))}</ul>
    </div>
  ) : (
    <ul className={`grid h-full auto-rows-[minmax(9rem,1fr)] gap-3 overflow-y-auto ${columns}`}>{everyone.map((p) => tileOf(p))}</ul>
  );

  const alone = everyone.length === 1 && presenting.length === 0;
  const invite = alone && <Invite code={code} />;
  const unread = panel !== 'chat' && chat.messages.some((m) => !m.mine && m.id > seen);
  const chatLabel = unread ? 'Tin nhắn, có tin mới' : 'Tin nhắn';
  const unreadDot = unread && <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#8ab4f8]" />;
  const openPanel = (which: 'info' | 'people' | 'chat') => setPanel((open) => (open === which ? null : which));
  const controls = (
    <div className="flex items-center justify-center gap-3">
      <button type="button" onClick={() => void toggle('mic')} aria-pressed={me.isMicrophoneEnabled} aria-label={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'} title={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'} className={`${control} ${me.isMicrophoneEnabled ? plain : off}`}>
        {me.isMicrophoneEnabled ? <Mic className="h-5 w-5" aria-hidden="true" /> : <MicOff className="h-5 w-5" aria-hidden="true" />}
      </button>
      <button type="button" onClick={() => void toggle('camera')} aria-pressed={me.isCameraEnabled} aria-label={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'} title={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'} className={`${control} ${me.isCameraEnabled ? plain : off}`}>
        {me.isCameraEnabled ? <Video className="h-5 w-5" aria-hidden="true" /> : <VideoOff className="h-5 w-5" aria-hidden="true" />}
      </button>
      {canPresent && (
        <button type="button" onClick={() => void toggle('screen')} aria-pressed={me.isScreenShareEnabled} aria-label={me.isScreenShareEnabled ? 'Dừng trình bày' : 'Trình bày màn hình'} title={me.isScreenShareEnabled ? 'Dừng trình bày' : 'Trình bày màn hình'} className={`${control} w-12 ${me.isScreenShareEnabled ? 'bg-[#8ab4f8] !text-[#202124]' : 'bg-[#3c4043] hover:bg-[#4a4e51]'}`}>
          <MonitorUp className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      <button type="button" onClick={hangUp} aria-label="Rời cuộc gọi" title="Rời cuộc gọi" className={`${control} ml-3 w-[4.5rem] bg-[#ea4335] hover:bg-[#d93025]`}>
        <Phone className="h-5 w-5 rotate-[135deg] fill-current" aria-hidden="true" />
      </button>
    </div>
  );
  const alert = error && <p role="alert" className="text-center text-sm text-[#f28b82]">{error}</p>;

  if (!full) {
    return (
      <div className="flex min-h-[420px] flex-col justify-between gap-4 overflow-hidden rounded-3xl bg-zinc-950 p-4 text-white shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
            Đang trong cuộc gọi
          </span>
          <span className="text-xs font-bold tabular-nums text-white/75">{elapsedLabel}</span>
        </div>

        <div className="relative min-h-[260px] flex-1">{pictures}{invite}</div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 p-1.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => void toggle('mic')}
              aria-pressed={me.isMicrophoneEnabled}
              aria-label={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'}
              title={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                me.isMicrophoneEnabled ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              } ${focusRing}`}
            >
              {me.isMicrophoneEnabled ? <Mic className="h-4 w-4" aria-hidden="true" /> : <MicOff className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => void toggle('camera')}
              aria-pressed={me.isCameraEnabled}
              aria-label={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'}
              title={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                me.isCameraEnabled ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              } ${focusRing}`}
            >
              {me.isCameraEnabled ? <Video className="h-4 w-4" aria-hidden="true" /> : <VideoOff className="h-4 w-4" aria-hidden="true" />}
            </button>
            {canPresent && (
              <button
                type="button"
                onClick={() => void toggle('screen')}
                aria-pressed={me.isScreenShareEnabled}
                aria-label={me.isScreenShareEnabled ? 'Dừng trình bày' : 'Trình bày màn hình'}
                title={me.isScreenShareEnabled ? 'Dừng trình bày' : 'Trình bày màn hình'}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  me.isScreenShareEnabled ? 'bg-sky-400 text-zinc-950' : 'bg-white/15 text-white hover:bg-white/25'
                } ${focusRing}`}
              >
                <MonitorUp className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => { setPanel('chat'); setFull(true); }}
              aria-label={chatLabel}
              title="Tin nhắn"
              className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 ${focusRing}`}
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              {unreadDot}
            </button>
            <button
              type="button"
              onClick={() => setFull(true)}
              aria-label="Mở toàn màn hình"
              title="Mở toàn màn hình"
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 ${focusRing}`}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={hangUp}
              aria-label="Rời phòng"
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-bold text-white transition-colors hover:bg-rose-700 ${focusRing}`}
            >
              <Phone className="h-3.5 w-3.5 rotate-[135deg] fill-current" aria-hidden="true" />
              <span>Rời phòng</span>
            </button>
          </div>
        </div>
        {alert}
      </div>
    );
  }

  return (
    <>
      <p className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-8 text-center text-sm text-[var(--text-secondary)]">Bạn đang trong cuộc gọi.</p>
      {createPortal(
        <div ref={stage} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Cuộc gọi của ${name}`} onKeyDown={(e) => { if (e.key === 'Escape') setPanel(null); }} className="fixed inset-0 z-[9000] flex h-[100dvh] flex-col bg-[#202124] text-white outline-none">
          <div className="relative flex min-h-0 flex-1 gap-3 p-3">
            <div className="relative min-w-0 flex-1">
              {pictures}
              {invite}
            </div>
            {panel && (
              <aside aria-label={panel === 'info' ? 'Thông tin cuộc gọi' : panel === 'chat' ? 'Tin nhắn trong cuộc gọi' : 'Mọi người'} style={darkPanel} className="absolute inset-3 z-10 flex flex-col overflow-hidden rounded-2xl border border-[#5f6368] bg-[#28292c] text-white [&_.text-amber-700]:!text-[#fdd663] [&_.text-red-600]:!text-[#f28b82] md:static md:w-[22.5rem] md:shrink-0">
                <div className="flex items-center justify-between border-b border-[#5f6368] py-2 pl-5 pr-2">
                  <h2 className="text-base font-bold">{panel === 'info' ? 'Thông tin cuộc gọi' : panel === 'chat' ? 'Tin nhắn trong cuộc gọi' : 'Mọi người'}</h2>
                  <div className="ml-auto" />
                  {panel === 'chat' && isOwner && <ChatSettings allowed={chat.allowed} onAllow={(value) => void chat.setAllowed(room.room, value)} />}
                  <button type="button" onClick={() => setPanel(null)} aria-label="Đóng bảng" title="Đóng" className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--bg-subtle)] ${focusRing}`}>
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
                {panel === 'chat' ? (
                  <ChatPanel messages={chat.messages} myId={me.identity} allowed={chat.allowed} isOwner={isOwner} onSend={(content) => chat.write(room.room, content)} onReact={(mid, emoji) => void chat.react(room.room, mid, emoji)} onSeen={setSeen} />
                ) : (
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
                    {panel === 'info' ? info : people(everyone.map((p) => ({ id: p.identity, name: p.name ?? '', mic: p.isMicrophoneEnabled })))}
                  </div>
                )}
              </aside>
            )}
          </div>
          {alert}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-4 pt-1 md:grid md:grid-cols-[1fr_auto_1fr]">
            <p className="hidden min-w-0 items-center gap-3 text-base font-semibold md:flex">
              <Clock /> <span aria-hidden="true" className="text-white/40">|</span> <span className="truncate">{name}</span>
            </p>
            {controls}
            <div className="flex items-center justify-end gap-1">
              <button type="button" onClick={() => { setPanel(null); setFull(false); }} aria-label="Thu nhỏ cuộc gọi" title="Thu nhỏ cuộc gọi" className={icon}>
                <Minimize2 className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => openPanel('chat')} aria-pressed={panel === 'chat'} aria-label={chatLabel} title="Tin nhắn" className={`${icon} ${panel === 'chat' ? 'bg-white/10 !text-[#8ab4f8]' : ''}`}>
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
                {unreadDot}
              </button>
              <button type="button" onClick={() => openPanel('info')} aria-pressed={panel === 'info'} aria-label="Thông tin cuộc gọi" title="Thông tin cuộc gọi" className={`${icon} ${panel === 'info' ? 'bg-white/10 !text-[#8ab4f8]' : ''}`}>
                <Info className="h-5 w-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => openPanel('people')} aria-pressed={panel === 'people'} aria-label={waiting > 0 ? `Mọi người, ${waiting} yêu cầu chờ duyệt` : 'Mọi người'} title="Mọi người" className={`${icon} ${panel === 'people' ? 'bg-white/10 !text-[#8ab4f8]' : ''}`}>
                <Users className="h-5 w-5" aria-hidden="true" />
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#5f6368] px-1 text-[11px] font-bold text-white">{everyone.length}</span>
                {waiting > 0 && <span aria-hidden="true" className="absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#fbbc04]" />}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
