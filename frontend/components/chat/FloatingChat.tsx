"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { findBestVoice } from '@/components/learning/speechHelper';
import { mostlyVietnamese, spokenParts } from '@/lib/tutor/speech';
import { copyText } from '@/lib/tutor/markdown';
import { AudioLines, BookOpen, Bot, Check, Copy, Headphones, Maximize2, MessagesSquare, Mic, Minimize2, PanelLeft, Paperclip, Pencil, PhoneOff, RotateCcw, Send, Square, SquarePen, Target, Volume2, X } from 'lucide-react';
import { useVoiceCall } from './useVoiceCall';
import { useTutorChat } from './useTutorChat';
import { MistakeCard } from './MistakeCard';
import { ChatMarkdown } from './ChatMarkdown';
import { ChatSidebar } from './ChatSidebar';
import { ChatAttachment } from './ChatAttachment';
import { useSpeechCapture } from '@/components/learning/useSpeechCapture';
import { ACCEPTED_FILES, MAX_FILES, MAX_TOTAL_BYTES, fileBytes, prepareFile, type OutgoingFile } from '@/lib/tutor/files';
import { plainText } from '@/lib/tutor/markdown';
import { findMistakes } from '@/lib/tutor/mistakes';
import type { TutorMessage } from '@/lib/tutorApi';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo } from '@/lib/languages';

/** Shown in an empty chat; it is not part of the saved conversation. */
const GREETING: TutorMessage = {
  role: 'model',
  text: "Hi! I'm your English tutor. Chat with me in English, or ask me about a word, grammar or TOEIC.",
  textVi: 'Chào bạn! Mình là gia sư tiếng Anh. Hãy trò chuyện bằng tiếng Anh, hoặc hỏi mình về từ vựng, ngữ pháp, TOEIC nhé.',
};

const QUICK_PROMPTS = [
  { title: 'Luyện nói', text: 'Let’s practice a daily conversation', Icon: MessagesSquare },
  { title: 'Hỏi từ vựng', text: 'Phân biệt affect và effect giúp mình', Icon: BookOpen },
  { title: 'Mẹo TOEIC', text: 'Mẹo làm nhanh TOEIC Part 5', Icon: Target },
];

/** What the empty chat says and offers in a course other than English. */
const greetingIn = (name: string): TutorMessage => ({
  role: 'model',
  text: `Chào bạn! Mình là gia sư ${name.toLowerCase()}. Hãy trò chuyện bằng ${name.toLowerCase()}, hoặc hỏi mình về từ vựng và ngữ pháp bằng tiếng Việt nhé.`,
});
const promptsIn = (name: string) => [
  { title: 'Luyện nói', text: `Mình cùng luyện một đoạn hội thoại ${name.toLowerCase()} hằng ngày nhé`, Icon: MessagesSquare },
  { title: 'Hỏi từ vựng', text: `Dạy mình 5 từ ${name.toLowerCase()} hay dùng nhất`, Icon: BookOpen },
];

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const headerButton = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand)] cursor-pointer';
const action = 'inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]';
const round = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
const solid = `${round} bg-[var(--brand)] text-[var(--on-brand)] shadow-sm hover:bg-[var(--brand-hover)] disabled:bg-[var(--bg-muted)] disabled:text-[var(--text-muted)] disabled:opacity-100 disabled:shadow-none`;

/** A chat bubble in the corner of every page: talk to the AI tutor without leaving what you are doing. */
export function FloatingChat() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [history, setHistory] = useState(false);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<OutgoingFile[]>([]);
  const [fileError, setFileError] = useState('');
  // the sentence in the box came from the microphone, so the person may want to hear themselves or say it again
  const [fromMic, setFromMic] = useState(false);
  // what is being read aloud and on which message (one at a time: they share the microphone); -1 is the call screen
  const [practice, setPractice] = useState<{ index: number; target: string } | null>(null);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<{ index: number; text: string } | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const { currentLanguage } = useAuth();
  const course = getLanguageInfo(currentLanguage);
  const [saysVietnamese, setSaysVietnamese] = useState(false);
  const speakLang = saysVietnamese ? 'vi' : currentLanguage;
  const greeting = currentLanguage === 'en' ? GREETING : greetingIn(course.name);
  const quickPrompts = currentLanguage === 'en' ? QUICK_PROMPTS : promptsIn(course.name);
  const chat = useTutorChat(open);
  const { messages, busy, partial } = chat;
  // The tutor's last message is sent along as a hint ("furniture" is easier to hear after a question about furniture).
  const lastTutorRef = useRef<string | undefined>(undefined);
  const speech = useSpeechCapture(speakLang, false, { engine: 'server', context: () => lastTutorRef.current });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // follow the answer as it grows, unless the reader has scrolled up
  const follow = useRef(true);

  // notes about single messages belong to the chat they were made in
  const [shownChat, setShownChat] = useState(chat.activeId);
  if (shownChat !== chat.activeId) {
    setShownChat(chat.activeId);
    if (shownChat !== null) {
      setFlipped(new Set());
      setPractice(null);
      setEditing(null);
      setCopied(null);
    }
  }

  useEffect(() => {
    const el = scroller.current;
    if (open && el && follow.current) el.scrollTop = el.scrollHeight;
  }, [open, messages, partial, chat.error]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (history && !expanded) setHistory(false);
      else if (expanded) setExpanded(false);
      else setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, expanded, history]);

  // the box grows with what is typed, up to a few lines
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text, open, expanded]);

  const sendText = async (rawBody: string) => {
    const body = rawBody.trim();
    if (!body || busy) return null;
    follow.current = true;
    setText('');
    setFromMic(false);
    return chat.send(body);
  };

  /** One turn of the voice call: the tutor waits afterwards when there is a mistake to look at. */
  const callTurn = async (said: string) => {
    setPractice(null);
    const result = await sendText(said);
    return { answer: result?.reply ?? null, hold: !!findMistakes(said, result?.said?.correction) };
  };

  const submit = async () => {
    const body = text.trim();
    if ((!body && !files.length) || busy) return;
    const sending = files;
    follow.current = true;
    setText('');
    setFiles([]);
    setFromMic(false);
    setFileError('');
    const { refused } = await chat.send(body, sending);
    // nothing was accepted: give back what was typed and chosen
    if (refused) {
      setText((now) => now || body);
      setFiles((now) => (now.length ? now : sending));
    }
  };

  const attach = async (chosen: File[]) => {
    if (!chosen.length) return;
    setFileError('');
    const next = [...files];
    for (const file of chosen) {
      if (next.length >= MAX_FILES) {
        setFileError(`Mỗi tin nhắn gửi tối đa ${MAX_FILES} tệp.`);
        break;
      }
      try {
        const ready = await prepareFile(file);
        if (next.reduce((sum, f) => sum + fileBytes(f), fileBytes(ready)) > MAX_TOTAL_BYTES) setFileError('Tổng dung lượng tệp tối đa 8 MB.');
        else next.push(ready);
      } catch (err) {
        setFileError(err instanceof Error ? err.message : 'Không đọc được tệp.');
      }
    }
    setFiles(next);
  };

  const call = useVoiceCall(speech, callTurn);
  const lastTutor = [...messages].reverse().find((m) => m.role === 'model') ?? greeting;
  const lastSaid = call.state === 'speaking' || call.state === 'feedback' ? [...messages].reverse().find((m) => m.role === 'user') : undefined;
  const callMistakes = lastSaid ? findMistakes(lastSaid.text, lastSaid.correction) : null;
  const practiseInCall = (target: string | null) => {
    // reading aloud must not record the tutor's voice
    if (target !== null) call.interrupt();
    setPractice(target === null ? null : { index: -1, target });
  };
  useEffect(() => {
    lastTutorRef.current = plainText(lastTutor.text);
  });

  // What the microphone heard goes into the box, so it can be fixed before sending.
  useEffect(() => {
    if (speech.finalTranscript && call.state === 'off') {
      setText(speech.finalTranscript.slice(0, 4000));
      setFromMic(true);
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.finalTranscript]);
  // Closing the window must not leave the microphone on.
  useEffect(() => {
    if (!open) {
      if (call.state !== 'off') call.end();
      else if (speech.isRecording) void speech.toggle();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Plays the person's own last recording back. */
  const hearMyself = () => {
    if (!speech.recordingUrl) return;
    const audio = new Audio(speech.recordingUrl);
    void audio.play().catch(() => {});
  };

  const sayAgain = () => {
    setText('');
    setFromMic(false);
    if (!speech.isRecording && !speech.isTranscribing) void speech.toggle();
  };

  // which answer is being read out; the number drops the events of a reading that was stopped or replaced
  const [reading, setReading] = useState<number | null>(null);
  const readingRun = useRef(0);
  const stopReading = useCallback(() => {
    readingRun.current++;
    setReading(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);
  // nothing goes on talking after its chat is closed or left
  useEffect(() => stopReading, [open, chat.activeId, stopReading]);

  const readAnswer = (index: number, markdown: string) => {
    const again = reading === index;
    stopReading();
    if (again || !('speechSynthesis' in window)) return;
    const all = spokenParts(markdown);
    const voices = window.speechSynthesis.getVoices();
    const parts = all.filter((p) => p.lang === 'en' || !voices.length || findBestVoice('vi-VN'));
    if (!parts.length) {
      if (all.length) setFileError('Máy chưa có giọng đọc tiếng Việt.');
      return;
    }
    const run = readingRun.current;
    const done = () => {
      if (run === readingRun.current) setReading(null);
    };
    setReading(index);
    parts.forEach((part, n) => {
      const locale = part.lang === 'vi' ? 'vi-VN' : course.ttsLocale;
      const utter = new SpeechSynthesisUtterance(part.text);
      utter.lang = locale;
      const voice = findBestVoice(locale);
      if (voice) utter.voice = voice;
      utter.rate = 0.95;
      utter.onerror = done;
      if (n === parts.length - 1) utter.onend = done;
      window.speechSynthesis.speak(utter);
    });
  };

  const speakOut = (sentence: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    stopReading();
    const utter = new SpeechSynthesisUtterance(sentence);
    utter.lang = VIETNAMESE.test(sentence) ? 'vi-VN' : course.ttsLocale;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const copy = async (index: number, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(index);
      setTimeout(() => setCopied((c) => (c === index ? null : c)), 2000);
    } catch {
      setFileError('Trình duyệt không cho sao chép. Hãy bôi đen rồi chép tay.');
    }
  };

  const toggleExpanded = () => {
    setExpanded((v) => !v);
    // a full screen has room to keep the list open; a phone does not
    setHistory(!expanded && window.innerWidth >= 768);
  };

  const newChat = () => {
    chat.newChat();
    setText('');
    setFiles([]);
    setFileError('');
    setFlipped(new Set());
    setPractice(null);
    setEditing(null);
    if (!expanded) setHistory(false);
  };

  const coursePhrase = course.name.replace(/^Tiếng\s+/i, 'tiếng ');
  const shown = messages.length ? messages : [greeting];
  const column = expanded ? 'px-[max(0.875rem,calc(50%_-_24rem))]' : 'px-3.5';
  const canSend = !!(text.trim() || files.length);
  const waitingAnswer = !busy && !!chat.activeId && messages.at(-1)?.role === 'user';
  // nothing said yet: the welcome and the box sit together in the middle
  const fresh = !messages.length && !busy && !chat.activeId && !chat.error;

  return (
    <div className={`floating-chat-root fixed bottom-20 right-4 ${open && expanded ? 'z-[100]' : 'z-50'} md:bottom-6 md:right-6`}>
      {open && (
        <section
          role="dialog"
          aria-label="Chat với gia sư AI"
          className={
            expanded
              ? 'fixed inset-0 z-[100] flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg-card)]'
              : 'mb-3.5 flex h-[min(36rem,76vh)] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.28)] animate-fade-up'
          }
        >
          {/* Header */}
          <header className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-card)] px-4 py-2.5 text-[var(--text-primary)]">
            <button type="button" onClick={() => setHistory((v) => !v)} title="Đóng/mở thanh lịch sử" aria-label="Đóng/mở thanh lịch sử" aria-expanded={history} className={headerButton}>
              <PanelLeft className="h-4 w-4" aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold leading-tight">Gia sư AI</div>
              <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">{chat.list.find((c) => c.id === chat.activeId)?.title ?? `Hỏi bài hoặc luyện nói ${coursePhrase}`}</div>
            </div>
            {/* the open list has its own, larger button for this */}
            {!(history && call.state === 'off') && (
              <button type="button" onClick={newChat} title="Cuộc trò chuyện mới" aria-label="Làm mới cuộc trò chuyện" className={headerButton}>
                <SquarePen className="h-4 w-4" aria-hidden />
              </button>
            )}
            <button type="button" onClick={toggleExpanded} title="Phóng to / Thu gọn cửa sổ" aria-label={expanded ? 'Thu nhỏ' : 'Phóng to'} aria-pressed={expanded} className={headerButton}>
              {expanded ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
            </button>
            <button type="button" onClick={() => setOpen(false)} title="Đóng" aria-label="Đóng" className={headerButton}>
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="relative flex min-h-0 flex-1">
            {history && call.state === 'off' && (
              <>
                {/* beside the chat on a wide full screen, over it otherwise */}
                <button type="button" tabIndex={-1} aria-label="Đóng lịch sử" onClick={() => setHistory(false)} className={`absolute inset-0 z-10 bg-black/30 ${expanded ? 'md:hidden' : ''}`} />
                <div className={`absolute inset-y-0 left-0 z-20 ${expanded ? 'md:static' : ''}`}>
                  <ChatSidebar
                    list={chat.list}
                    activeId={chat.activeId}
                    onNew={newChat}
                    onOpen={(id) => {
                      follow.current = true;
                      void chat.openChat(id);
                      if (!expanded || window.innerWidth < 768) setHistory(false);
                    }}
                    onRename={chat.rename}
                    onRemove={chat.remove}
                  />
                </div>
              </>
            )}

            <div
              className={`flex min-w-0 flex-1 flex-col${fresh && call.state === 'off' ? ' justify-center-safe overflow-y-auto' : ''}`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
              onDrop={(e) => {
                if (!e.dataTransfer.files.length) return;
                e.preventDefault();
                void attach(Array.from(e.dataTransfer.files));
              }}
            >
              {call.state !== 'off' && (
                <div className={`flex min-h-0 flex-1 flex-col items-center justify-between gap-3 bg-[var(--bg-base)]/40 text-center ${callMistakes ? 'px-3 py-3' : 'px-5 py-6'}`} role="status" aria-live="polite" data-testid="call-view">
                  <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center-safe gap-4 overflow-y-auto">
                    <button
                      type="button"
                      onClick={call.state === 'speaking' ? call.interrupt : undefined}
                      aria-label={call.state === 'speaking' ? 'Ngắt lời gia sư để nói' : 'Gia sư AI'}
                      title={call.state === 'speaking' ? 'Bấm để ngắt lời' : undefined}
                      className={`relative flex ${callMistakes ? 'h-14 w-14' : 'h-28 w-28'} shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-hover)] text-[var(--on-brand)] shadow-lg ${call.state === 'speaking' ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <span
                        className={`absolute inset-0 rounded-full border-4 border-[var(--brand)]/40 ${call.state === 'speaking' ? 'animate-ping' : ''}`}
                        style={call.state === 'listening' ? { transform: `scale(${1 + Math.min(1, speech.level) * 0.35})`, transition: 'transform 80ms' } : undefined}
                        aria-hidden="true"
                      />
                      {call.state === 'thinking' ? (
                        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-current" />
                        </span>
                      ) : call.state === 'speaking' ? (
                        <Volume2 className={callMistakes ? 'h-6 w-6' : 'h-10 w-10'} aria-hidden />
                      ) : (
                        <Mic className={callMistakes ? 'h-6 w-6' : 'h-10 w-10'} aria-hidden />
                      )}
                    </button>
                    <p className="text-sm font-extrabold text-[var(--text-primary)]">
                      {call.state === 'listening'
                        ? speech.isTranscribing
                          ? speech.modelStatus === 'loading'
                            ? `Đang tải bộ nhận giọng nói lần đầu${speech.modelProgress ? ` (${Math.round(speech.modelProgress)}%)` : ''}...`
                            : 'Đang nghe lại câu bạn nói...'
                          : speech.isRecording
                            ? 'Đang nghe bạn nói...'
                            : 'Đang bật micro...'
                        : call.state === 'thinking'
                          ? 'Gia sư đang suy nghĩ...'
                          : call.state === 'feedback'
                            ? 'Xem chỗ cần sửa rồi bấm Nói tiếp'
                            : 'Gia sư đang nói (bấm vào vòng tròn để ngắt lời)'}
                    </p>
                    {call.heard && !callMistakes && (
                      <p className="max-w-full rounded-2xl bg-[var(--brand)]/10 px-3.5 py-2 text-sm text-[var(--text-primary)]"><span className="font-bold">Bạn:</span> {call.heard}</p>
                    )}
                    {callMistakes && lastSaid && (
                      <MistakeCard message={lastSaid} mistakes={callMistakes} practising={practice?.index === -1 ? practice.target : null} onPractise={practiseInCall} onListen={(s) => { call.interrupt(); speakOut(s); }} />
                    )}
                    {call.state !== 'listening' && (
                      <div className="max-h-32 max-w-full shrink-0 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2 text-left text-sm text-[var(--text-primary)]">
                        <ChatMarkdown text={partial || lastTutor.text} />
                        {lastTutor.textVi && VIETNAMESE.test(call.heard) && <p className="mt-1 text-xs text-[var(--text-secondary)]">{lastTutor.textVi}</p>}
                      </div>
                    )}
                    {(call.notice || chat.error) && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">{call.notice || chat.error}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    {call.state === 'feedback' ? (
                      <button type="button" onClick={() => { setPractice(null); window.speechSynthesis?.cancel(); call.resume(); }} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--brand)] px-5 py-2 text-xs font-extrabold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]">
                        <Mic className="h-4 w-4" aria-hidden /> Nói tiếp
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={call.finishTalking}
                        disabled={call.state !== 'listening' || !speech.isRecording}
                        className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] disabled:opacity-40 cursor-pointer"
                      >
                        Nói xong
                      </button>
                    )}
                    <button type="button" onClick={() => { setPractice(null); call.end(); }} className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-rose-700 cursor-pointer">
                      <PhoneOff className="h-4 w-4" aria-hidden /> Kết thúc
                    </button>
                  </div>
                </div>
              )}

              {call.state === 'off' && (
                <>
                  {/* Messages */}
                  <div
                    ref={scroller}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                    }}
                    className={`space-y-3.5 py-3.5 ${fresh ? 'shrink-0' : 'flex-1 overflow-y-auto bg-[var(--bg-base)]/40'} ${column}`}
                  >
                    {fresh ? (
                      <div className="flex flex-col items-center gap-3 text-center">
                        <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-light)] text-[var(--brand-text)] ring-4 ring-[var(--bg-card)] shadow-md">
                          <video src="/tutor-avatar.mp4" poster="/tutor-avatar.jpg" autoPlay loop muted playsInline aria-hidden="true" className="h-full w-full object-cover motion-reduce:hidden" />
                          <Bot className="hidden h-8 w-8 motion-reduce:block" aria-hidden />
                        </span>
                        <div>
                          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Hôm nay bạn muốn luyện gì?</h2>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">Trò chuyện bằng {coursePhrase}, hoặc hỏi về từ vựng, ngữ pháp{currentLanguage === 'en' ? ', TOEIC' : ''}.</p>
                        </div>
                        <div className={`grid w-full gap-2 text-left ${expanded ? 'sm:grid-cols-3' : ''}`}>
                          {quickPrompts.map(({ title, text: prompt, Icon }) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => void sendText(prompt)}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border text-left border-[var(--border)] bg-[var(--bg-card)] p-3 transition-colors hover:border-rose-300 hover:bg-rose-50/70 focus-visible:outline-2 focus-visible:outline-[var(--brand)] dark:hover:bg-[var(--brand-light)] ${expanded ? 'sm:flex-col' : ''}`}
                            >
                              <Icon className="h-5 w-5 shrink-0 text-[var(--brand-text)]" aria-hidden />
                              <span className="min-w-0">
                                <span className="block text-sm font-bold text-[var(--text-primary)]">{title}</span>
                                <span className="block text-xs text-[var(--text-secondary)]">{prompt}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : shown.map((m, i) => {
                      // A learner who asked in Vietnamese is shown the Vietnamese answer straight away.
                      // an answer already in Vietnamese has nothing to translate, even if one was stored with it
                      const translated = !!m.textVi && !mostlyVietnamese(m.text);
                      const viOpen = translated && (m.role === 'model' && VIETNAMESE.test(shown[i - 1]?.text ?? '')) !== flipped.has(i);
                      const editable = m.role === 'user' && !busy && !!chat.activeId;
                      const mistakes = m.role === 'user' ? findMistakes(m.text, m.correction) : null;
                      return (
                        <div key={i} data-testid={`message-${m.role}`} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                          {m.attachments && (
                            <div className="mb-1.5 flex max-w-[88%] flex-wrap justify-end gap-1.5">
                              {m.attachments.map((a, j) => <ChatAttachment key={a.id || j} file={a} />)}
                            </div>
                          )}
                          {editing?.index === i ? (
                            <form
                              className="w-full space-y-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!editing.text.trim() && !m.attachments?.length) return;
                                setEditing(null);
                                follow.current = true;
                                chat.edit(i, editing.text.trim());
                              }}
                            >
                              <textarea autoFocus aria-label="Sửa tin nhắn" rows={3} maxLength={4000} value={editing.text} onChange={(e) => setEditing({ index: i, text: e.target.value })} className="w-full rounded-2xl border border-[var(--brand)] bg-[var(--bg-card)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none" />
                              <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setEditing(null)} className={action}>Huỷ</button>
                                <button type="submit" className="cursor-pointer rounded-full bg-[var(--brand)] px-3 py-1 text-[11px] font-extrabold text-[var(--on-brand)]">Lưu và gửi</button>
                              </div>
                            </form>
                          ) : (
                            (m.text || m.role === 'model') && (
                              <div className={`flex items-end gap-2 ${m.role === 'user' ? 'max-w-[88%] flex-row-reverse' : 'max-w-[94%] flex-row'}`}>
                                {m.role === 'model' && (
                                  <img src="/tutor-avatar.jpg" alt="" aria-hidden="true" className="mb-0.5 h-7 w-7 shrink-0 rounded-full bg-[var(--brand-light)] object-cover" />
                                )}
                                <div className={`min-w-0 rounded-2xl px-3.5 py-2.5 shadow-xs ${m.role === 'user' ? 'whitespace-pre-wrap break-words rounded-br-sm bg-[var(--brand)] text-sm leading-relaxed text-[var(--on-brand)]' : 'rounded-bl-sm border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)]'}`}>
                                  {m.role === 'user' ? m.text : <ChatMarkdown text={m.text} />}
                                </div>
                              </div>
                            )
                          )}

                          {m.role === 'user' && editing?.index !== i && (
                            <div className="mt-1 flex gap-1.5">
                              {editable && (
                                <button type="button" onClick={() => setEditing({ index: i, text: m.text })} aria-label="Sửa tin nhắn này" className={action}>
                                  <Pencil className="h-3 w-3" aria-hidden /> Sửa
                                </button>
                              )}
                            </div>
                          )}

                          {mistakes && (
                            <div className="mt-1.5 w-full max-w-[88%]">
                              <MistakeCard
                                message={m}
                                mistakes={mistakes}
                                practising={practice?.index === i ? practice.target : null}
                                onPractise={(target) => {
                                  if (speech.isRecording) void speech.toggle();
                                  setPractice(target === null ? null : { index: i, target });
                                }}
                                onListen={speakOut}
                              />
                            </div>
                          )}

                          {m.role === 'model' && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-9">
                              {m.stopped && <span className="text-[11px] font-semibold text-[var(--text-muted)]">Đã dừng</span>}
                              {messages.length > 0 && (
                                <button type="button" onClick={() => void copy(i, copyText(m.text))} className={action}>
                                  {copied === i ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />} {copied === i ? 'Đã chép' : 'Sao chép'}
                                </button>
                              )}
                              {i === shown.length - 1 && !busy && !!chat.activeId && (
                                <button type="button" onClick={() => { follow.current = true; setPractice(null); stopReading(); setFlipped((s) => { const n = new Set(s); n.delete(i); return n; }); chat.regenerate(); }} className={action}>
                                  <RotateCcw className="h-3 w-3" aria-hidden /> Tạo lại
                                </button>
                              )}
                              <button type="button" onClick={() => readAnswer(i, m.text)} aria-pressed={reading === i} title={reading === i ? 'Dừng đọc' : 'Nghe phát âm'} aria-label={reading === i ? 'Dừng đọc' : 'Nghe phát âm'} className={action}>
                                {reading === i ? <Square className="h-3 w-3 fill-current" aria-hidden /> : <Volume2 className="h-3 w-3" aria-hidden />} {reading === i ? 'Dừng' : 'Nghe'}
                              </button>
                              {translated && (
                                <button type="button" onClick={() => setFlipped((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; })} className={`${action} !font-bold !text-[var(--brand-text)]`}>
                                  {viOpen ? 'Ẩn nghĩa' : 'Xem nghĩa'}
                                </button>
                              )}
                            </div>
                          )}

                          {viOpen && (
                            <p className="mt-1.5 ml-9 max-w-[82%] whitespace-pre-wrap rounded-r-xl border-l-[3px] border-[var(--brand)] bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                              {m.textVi}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {busy && (
                      <div className="flex items-end gap-2" data-testid="tutor-answering">
                        <img src="/tutor-avatar.jpg" alt="" aria-hidden="true" className="h-7 w-7 shrink-0 rounded-full bg-[var(--brand-light)] object-cover" />
                        <div className="min-w-0 max-w-[88%] rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2.5 text-[var(--text-primary)]">
                          {partial ? (
                            <ChatMarkdown text={partial} />
                          ) : (
                            <span className="inline-flex items-center gap-1 py-1" role="status" aria-label="Gia sư đang trả lời">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.3s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.15s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)]" />
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    {chat.error && (
                      <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                        {chat.error}{' '}
                        {waitingAnswer && <button type="button" onClick={chat.regenerate} className="cursor-pointer font-extrabold underline">Thử lại</button>}
                      </p>
                    )}
                  </div>

                  {(speech.isRecording || speech.isTranscribing || speech.error) && (
                    <p role="status" className={`flex items-center gap-2 border-t border-[var(--border)] bg-[var(--bg-card)] ${column} pt-2 text-xs font-semibold ${speech.error && !speech.isRecording && !speech.isTranscribing ? 'text-rose-600' : 'text-[var(--brand-text)]'}`}>
                      {speech.isRecording && <span className="h-2 shrink-0 rounded-full bg-rose-500 transition-all" style={{ width: `${8 + Math.min(1, speech.level) * 40}px` }} aria-hidden="true" />}
                      {speech.isRecording
                        ? 'Đang ghi âm. Bấm nút vuông khi nói xong.'
                        : speech.isTranscribing
                          ? speech.modelStatus === 'loading'
                            ? `Đang tải bộ nhận giọng nói lần đầu${speech.modelProgress ? ` (${Math.round(speech.modelProgress)}%)` : ''}...`
                            : 'Đang chuyển giọng nói thành chữ...'
                          : speech.error}
                    </p>
                  )}

                  {fromMic && text.trim() && !speech.isRecording && !speech.isTranscribing && (
                    <div data-testid="mic-check" className={`flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg-card)] ${column} pt-2 text-xs`}>
                      <span className="font-semibold text-[var(--text-secondary)]">Máy nghe được câu này. Sai thì sửa hoặc nói lại.</span>
                      {speech.recordingUrl && (
                        <button type="button" onClick={hearMyself} className={action}><Headphones className="h-3 w-3" aria-hidden /> Nghe lại</button>
                      )}
                      <button type="button" onClick={sayAgain} className={action}><Mic className="h-3 w-3" aria-hidden /> Nói lại</button>
                    </div>
                  )}

                  {/* Input Bar */}
                  <form
                    onSubmit={(e) => { e.preventDefault(); void submit(); }}
                    className={`${fresh ? 'shrink-0' : 'border-t border-[var(--border)]'} bg-[var(--bg-card)] ${expanded ? 'px-3 pt-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))]' : 'p-3'}`}
                  >
                    <div className={`rounded-3xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5 focus-within:border-[var(--brand)] focus-within:bg-[var(--bg-card)]${expanded ? ' mx-auto w-full max-w-[48rem]' : ''}`}>
                      {fileError && <p role="alert" className="px-2.5 py-1 text-xs font-medium text-rose-600">{fileError}</p>}
                      {files.length > 0 && (
                        <ul aria-label="Tệp đính kèm" className="flex flex-wrap gap-2 p-1.5">
                          {files.map((f, j) => (
                            <li key={j} className="relative">
                              <ChatAttachment file={{ id: '', ...f }} />
                              <button type="button" aria-label={`Bỏ tệp ${f.name}`} onClick={() => setFiles((all) => all.filter((_, k) => k !== j))} className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-card)]">
                                <X className="h-3 w-3" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="flex items-end gap-1">
                        <input ref={fileRef} type="file" multiple accept={ACCEPTED_FILES} className="hidden" data-testid="chat-files" onChange={(e) => { void attach(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
                        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Đính kèm tệp" title="Đính kèm tệp" className={`${round} text-[var(--brand-text)] hover:bg-[var(--brand-light)]`}>
                          <Paperclip className="h-4 w-4" />
                        </button>
                        <textarea
                          ref={inputRef}
                          rows={1}
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={(e) => {
                            // Enter sends, Shift+Enter starts a new line, and Enter that only finishes typing a word does nothing
                            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
                            e.preventDefault();
                            void submit();
                          }}
                          onPaste={(e) => {
                            const pasted = Array.from(e.clipboardData.files);
                            if (!pasted.length) return;
                            e.preventDefault();
                            void attach(pasted);
                          }}
                          maxLength={4000}
                          placeholder="Nhập tin nhắn…"
                          aria-label="Tin nhắn"
                          className="block min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setSaysVietnamese((v) => !v)}
                          disabled={speech.isRecording || speech.isTranscribing}
                          aria-label={`Ngôn ngữ trả lời: ${saysVietnamese ? 'Tiếng Việt (VN)' : `${course.name} (${currentLanguage.toUpperCase()})`}. Bấm để đổi`}
                          title={saysVietnamese ? 'Ngôn ngữ trả lời: Tiếng Việt (bấm để đổi)' : `Ngôn ngữ trả lời: ${course.name} (bấm để đổi)`}
                          className={`h-8 w-8 shrink-0 rounded-full border text-[11px] font-bold transition-colors disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${!saysVietnamese ? 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--brand)]' : 'border-amber-500/60 text-amber-700 dark:text-amber-300'}`}
                        >
                          {saysVietnamese ? 'VN' : currentLanguage.toUpperCase()}
                        </button>
                        <button
                          type="button"
                          onClick={speech.toggle}
                          disabled={!speech.supported || speech.isTranscribing || practice !== null}
                          aria-label={speech.isRecording ? 'Dừng ghi âm' : 'Nói bằng micro'}
                          title={speech.supported ? 'Nhập bằng giọng nói' : 'Trình duyệt này không ghi âm được'}
                          className={`${round} ${speech.isRecording ? 'animate-pulse bg-rose-600 text-white' : 'text-[var(--brand-text)] hover:bg-[var(--brand-light)]'}`}
                        >
                          {speech.isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
                        </button>
                        {/* one button on the right: stop while answering, send when there is something, talk when the box is empty */}
                        {busy ? (
                          <button key="stop" type="button" onClick={chat.stop} aria-label="Dừng trả lời" title="Dừng trả lời" className={solid}>
                            <Square className="h-3.5 w-3.5 fill-current" />
                          </button>
                        ) : !canSend && call.canCall ? (
                          <button key="voice" type="button" onClick={call.start} disabled={practice !== null || speech.isRecording} aria-label="Bắt đầu trò chuyện giọng nói trực tiếp" title="Bắt đầu trò chuyện giọng nói trực tiếp" className={solid}>
                            <AudioLines className="h-4 w-4" aria-hidden />
                          </button>
                        ) : (
                          <button key="send" type="submit" disabled={!canSend} aria-label="Gửi" title="Gửi" className={solid}>
                            <Send className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Floating Launcher Button */}
      {!(open && expanded) && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Đóng chat' : 'Mở chat với gia sư AI'}
            aria-expanded={open}
            title="Gia sư AI"
            className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-hover)] text-[var(--on-brand)] shadow-[0_12px_28px_-6px_rgba(0,0,0,0.35)] ring-4 ring-[var(--bg-card)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer"
          >
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full">
              {open ? (
                <X className="h-6 w-6" />
              ) : (
                // the tutor's animated face; muted and looping so it never makes a sound, and it stays still for anyone who asks for less motion
                <video src="/tutor-avatar.mp4" autoPlay loop muted playsInline preload="auto" aria-hidden="true" className="h-full w-full object-cover motion-reduce:hidden" />
              )}
              {!open && <Bot className="hidden h-6 w-6 motion-reduce:block" aria-hidden="true" />}
            </span>
            {!open && <span className="absolute right-0 top-0 z-10 h-3.5 w-3.5 rounded-full bg-emerald-400 ring-2 ring-white" />}
          </button>
        </div>
      )}
    </div>
  );
}
