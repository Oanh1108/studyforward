"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/authContext';
import { tutorApi, type TutorMessage, type TutorRequest, type TutorSummary } from '@/lib/tutorApi';
import type { OutgoingFile } from '@/lib/tutor/files';
import { plainText } from '@/lib/tutor/markdown';

/** Which chat was on screen, so that closing and reopening the window (or a reload) comes back to it. */
const ACTIVE_KEY = 'tutor-chat:active';
const message = (err: unknown) => (err instanceof Error ? err.message : 'Có lỗi xảy ra. Bạn thử lại nhé.');

export function useTutorChat(open: boolean) {
  const { currentLanguage } = useAuth();
  const [list, setList] = useState<TutorSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  /** The answer being written, or null when the tutor is not answering. */
  const [partial, setPartial] = useState<string | null>(null);
  const [error, setError] = useState('');
  const activeRef = useRef<string | null>(null);
  const messagesRef = useRef<TutorMessage[]>([]);
  const running = useRef<AbortController | null>(null);
  const loaded = useRef(false);
  // counts every change of conversation, so a slow load cannot overwrite what was opened after it
  const view = useRef(0);

  const show = useCallback((next: TutorMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const select = useCallback((id: string | null) => {
    activeRef.current = id;
    setActiveId(id);
    try {
      if (id) sessionStorage.setItem(ACTIVE_KEY, id);
      else sessionStorage.removeItem(ACTIVE_KEY);
    } catch {}
  }, []);

  const refresh = useCallback(() => {
    tutorApi.list().then(setList, () => {});
  }, []);

  const openChat = useCallback(async (id: string) => {
    running.current?.abort();
    const mine = ++view.current;
    setError('');
    try {
      const chat = await tutorApi.get(id);
      if (mine !== view.current) return;
      select(chat.id);
      show(chat.messages);
    } catch (err) {
      if (mine !== view.current) return;
      select(null);
      show([]);
      setError(message(err));
    }
  }, [select, show]);

  const newChat = useCallback(() => {
    running.current?.abort();
    view.current++;
    select(null);
    show([]);
    setError('');
  }, [select, show]);

  useEffect(() => {
    if (!open) return;
    refresh();
    if (loaded.current) return;
    loaded.current = true;
    let last: string | null = null;
    try {
      last = sessionStorage.getItem(ACTIVE_KEY);
    } catch {}
    // another account in the same tab gets "not found", which only means: start fresh
    if (last) void openChat(last).then(() => setError(''));
  }, [open, refresh, openChat]);

  useEffect(() => () => running.current?.abort(), []);

  /** Runs one turn. `shown` is what the screen says before the server answers. Gives back the reply as plain words and the learner's message with its correction. */
  const run = useCallback(async (request: TutorRequest, shown: TutorMessage[]): Promise<{ reply: string | null; said?: TutorMessage; refused: boolean }> => {
    if (running.current) return { reply: null, refused: true };
    const controller = new AbortController();
    running.current = controller;
    const mine = view.current;
    const before = messagesRef.current;
    const current = () => mine === view.current;
    let started = false;
    let answer = '';
    let reply: string | null = null;
    let said: TutorMessage | undefined;
    show(shown);
    setError('');
    setPartial('');
    try {
      await tutorApi.chat({ ...request, language: currentLanguage }, controller.signal, (event) => {
        if (!current()) return;
        if (event.type === 'start') {
          started = true;
          select(event.conversation.id);
          // the pictures just chosen keep their previews
          show(event.messages.map((m, i) => ({ ...m, attachments: m.attachments?.map((a, j) => ({ ...a, preview: shown[i]?.attachments?.[j]?.preview })) })));
          refresh();
        } else if (event.type === 'delta') {
          answer += event.text;
          setPartial(answer);
        } else if (event.type === 'done') {
          const last = event.messages[event.messages.length - 1];
          reply = plainText(last.text);
          said = event.messages[event.messages.length - 2];
          show(event.messages.map((m, i) => ({ ...m, attachments: m.attachments?.map((a, j) => ({ ...a, preview: messagesRef.current[i]?.attachments?.[j]?.preview })) })));
          setPartial(null);
          refresh();
        } else {
          setError(event.message);
          if (request.regenerate) show(before);
        }
      });
    } catch (err) {
      if (!controller.signal.aborted && current()) {
        setError(message(err));
        if (!started || request.regenerate) show(before);
      }
    } finally {
      if (controller.signal.aborted && current()) {
        if (answer.trim()) show([...messagesRef.current, { role: 'model', text: answer.trim(), stopped: true }]);
        else if (request.regenerate) show(before);
      }
      if (running.current === controller) {
        running.current = null;
        setPartial(null);
      }
    }
    return { reply, said, refused: !started && !controller.signal.aborted };
  }, [refresh, select, show, currentLanguage]);

  const send = useCallback((text: string, files: OutgoingFile[] = []) => {
    const attachments = files.map((f) => ({ id: '', name: f.name, mimeType: f.mimeType, preview: f.preview }));
    return run(
      {
        conversationId: activeRef.current ?? undefined,
        text,
        ...(files.length ? { files: files.map(({ name, mimeType, data }) => ({ name, mimeType, data })) } : {}),
      },
      [...messagesRef.current, { role: 'user', text, ...(attachments.length ? { attachments } : {}) }],
    );
  }, [run]);

  const regenerate = useCallback(() => {
    if (!activeRef.current) return;
    let kept = messagesRef.current;
    while (kept.length && kept[kept.length - 1].role === 'model') kept = kept.slice(0, -1);
    void run({ conversationId: activeRef.current, regenerate: true }, kept);
  }, [run]);

  const edit = useCallback((index: number, text: string) => {
    const old = messagesRef.current[index];
    if (!activeRef.current || !old) return;
    void run({ conversationId: activeRef.current, editIndex: index, text }, [...messagesRef.current.slice(0, index), { role: 'user', text, attachments: old.attachments }]);
  }, [run]);

  const stop = useCallback(() => running.current?.abort(), []);

  const rename = useCallback(async (id: string, title: string) => {
    try {
      await tutorApi.rename(id, title);
      refresh();
    } catch (err) {
      setError(message(err));
    }
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    try {
      await tutorApi.remove(id);
      if (activeRef.current === id) newChat();
      refresh();
    } catch (err) {
      setError(message(err));
    }
  }, [newChat, refresh]);

  return { list, activeId, messages, partial, busy: partial !== null, error, send, regenerate, edit, stop, openChat, newChat, rename, remove };
}
