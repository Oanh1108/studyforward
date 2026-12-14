"use client";

import { useEffect, useRef, useState } from 'react';
import type { Participant, Room } from 'livekit-client';
import { Loader2, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { studyGroupsApi } from '@/lib/studyGroupsApi';
import { stopCamera } from '@/lib/focus/camera';
import { focusRing, primaryButton } from '../../dictation/PracticeParts';

const control = `flex h-12 w-12 cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-50 ${focusRing}`;

type Kit = typeof import('livekit-client');

/** One person in the call: their camera, else their name, and their voice. */
function Tile({ kit, person, mine, version }: { kit: Kit; person: Participant; mine: boolean; version: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const camera = person.getTrackPublication(kit.Track.Source.Camera);
  const picture = camera && !camera.isMuted ? camera.track : undefined;
  const voice = mine ? undefined : person.getTrackPublication(kit.Track.Source.Microphone)?.track;
  const muted = !person.isMicrophoneEnabled;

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
    <li className={`relative aspect-video overflow-hidden rounded-2xl bg-black text-white ${person.isSpeaking ? 'ring-2 ring-emerald-400' : ''}`}>
      {picture ? (
        <video ref={video} autoPlay playsInline muted className={`h-full w-full object-cover ${mine ? '-scale-x-100' : ''}`} />
      ) : (
        <div className="flex h-full items-center justify-center text-3xl font-extrabold text-white/70" aria-hidden="true">
          {(person.name || '?').trim().charAt(0).toUpperCase()}
        </div>
      )}
      {!mine && <audio ref={audio} autoPlay />}
      <p className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold">
        {muted && <MicOff className="h-3.5 w-3.5 shrink-0" aria-label="Đang tắt mic" />}
        <span className="truncate">{person.name || 'Học viên'}{mine ? ' (bạn)' : ''}</span>
      </p>
    </li>
  );
}

/** The group's live video call. Nothing is turned on until the learner joins and presses the button for it. */
export function CallRoom({ groupId }: { groupId: number }) {
  const [state, setState] = useState<'out' | 'joining' | 'in'>('out');
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [room, setRoom] = useState<{ room: Room; kit: Kit } | null>(null);
  const current = useRef<Room | null>(null);
  // leaving the page hangs up, also while still connecting
  const attempt = useRef(0);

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
    setError(null);
    try {
      const [{ url, token }, kit] = await Promise.all([studyGroupsApi.callPass(groupId), import('livekit-client')]);
      const next = new kit.Room({ adaptiveStream: true, dynacast: true });
      const redraw = () => setVersion((v) => v + 1);
      const { RoomEvent: on } = kit;
      for (const event of [on.ParticipantConnected, on.ParticipantDisconnected, on.TrackSubscribed, on.TrackUnsubscribed, on.TrackMuted, on.TrackUnmuted, on.LocalTrackPublished, on.LocalTrackUnpublished, on.ActiveSpeakersChanged]) {
        next.on(event, redraw);
      }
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
      current.current = next;
      setRoom({ room: next, kit });
      setState('in');
    } catch (err) {
      if (mine !== attempt.current) return;
      setState('out');
      setError(err instanceof Error && err.message ? err.message : 'Không vào được cuộc gọi.');
    }
  };

  const toggle = async (what: 'mic' | 'camera') => {
    const me = current.current?.localParticipant;
    if (!me) return;
    setError(null);
    try {
      if (what === 'mic') await me.setMicrophoneEnabled(!me.isMicrophoneEnabled);
      else await me.setCameraEnabled(!me.isCameraEnabled);
      // browsers that hold sound back let it start on a click
      await current.current?.startAudio();
    } catch {
      setError(`Không mở được ${what === 'mic' ? 'mic' : 'camera'}. Hãy kiểm tra quyền trong trình duyệt.`);
    }
    setVersion((v) => v + 1);
  };

  if (state !== 'in' || !room) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-8 text-center">
        <Video className="h-8 w-8 text-[var(--brand-text)]" aria-hidden="true" />
        <p className="text-sm text-[var(--text-secondary)]">Vào cuộc gọi của nhóm. Mic và camera đang tắt cho đến khi bạn bật.</p>
        <button type="button" onClick={() => void join()} disabled={state === 'joining'} className={`${primaryButton} ${focusRing} inline-flex items-center gap-2`}>
          {state === 'joining' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {state === 'joining' ? 'Đang kết nối...' : 'Vào cuộc gọi'}
        </button>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
      </div>
    );
  }

  const me = room.room.localParticipant;
  const people: Participant[] = [me, ...room.room.remoteParticipants.values()];
  return (
    <div className="space-y-3">
      <ul className={`grid gap-3 ${people.length === 1 ? 'mx-auto max-w-2xl' : people.length <= 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {people.map((p) => (
          <Tile key={p.identity} kit={room.kit} person={p} mine={p === me} version={version} />
        ))}
      </ul>
      <div className="flex justify-center gap-3">
        <button type="button" onClick={() => void toggle('mic')} aria-pressed={me.isMicrophoneEnabled} aria-label={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'} title={me.isMicrophoneEnabled ? 'Tắt mic' : 'Bật mic'} className={`${control} ${me.isMicrophoneEnabled ? 'bg-[var(--brand)]' : 'bg-slate-600'}`}>
          {me.isMicrophoneEnabled ? <Mic className="h-5 w-5" aria-hidden="true" /> : <MicOff className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button type="button" onClick={() => void toggle('camera')} aria-pressed={me.isCameraEnabled} aria-label={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'} title={me.isCameraEnabled ? 'Tắt camera' : 'Bật camera'} className={`${control} ${me.isCameraEnabled ? 'bg-[var(--brand)]' : 'bg-slate-600'}`}>
          {me.isCameraEnabled ? <Video className="h-5 w-5" aria-hidden="true" /> : <VideoOff className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button type="button" onClick={hangUp} aria-label="Rời cuộc gọi" title="Rời cuộc gọi" className={`${control} bg-red-600`}>
          <PhoneOff className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {error && <p role="alert" className="text-center text-sm text-red-600 dark:text-red-300">{error}</p>}
    </div>
  );
}
