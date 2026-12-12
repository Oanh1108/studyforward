"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Bot, Headphones, Mic, Phone, PhoneOff, RotateCcw, Send, Sparkles, Square, Volume2, X } from 'lucide-react';
import { REVIEW_MS } from './useVoiceCall';
import { ReadAgainPanel } from './ReadAgainPanel';
import { communicationApi } from '@/lib/communicationApi';
import { useSpeechCapture } from '@/components/learning/useSpeechCapture';
import { useVoiceCall } from './useVoiceCall';

interface Msg {
  role: 'user' | 'model';
  text: string;
  textVi?: string;
  correction?: string;
  tip?: string;
}

const STORAGE_KEY = 'floating-chat:v1';
const GREETING: Msg = {
  role: 'model',
  text: "Hi! I'm your English tutor. Chat with me in English, or ask me about a word, grammar or TOEIC.",
  textVi: 'Chào bạn! Mình là gia sư tiếng Anh. Hãy trò chuyện bằng tiếng Anh, hoặc hỏi mình về từ vựng, ngữ pháp, TOEIC nhé.',
};

const QUICK_PROMPTS = [
  'Let’s practice a daily conversation',
  'Phân biệt affect và effect giúp mình',
  'Mẹo làm nhanh TOEIC Part 5',
];

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function load(): Msg[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    return Array.isArray(raw) && raw.length ? raw.slice(-40) : [GREETING];
  } catch {
    return [GREETING];
  }
}

/** A chat bubble in the corner of every page: talk to the AI tutor without leaving what you are doing. */
export function FloatingChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [text, setText] = useState('');
  // the sentence in the box came from the microphone, so the person may want to hear themselves or say it again
  const [fromMic, setFromMic] = useState(false);
  // which message's correction is being read aloud (one at a time: they share the microphone)
  const [practiceIdx, setPracticeIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const [speakLang, setSpeakLang] = useState<'en' | 'vi'>('en');
  // The tutor's last message is sent along as a hint ("furniture" is easier to hear after a question about furniture).
  const lastTutorRef = useRef<string | undefined>(undefined);
  const speech = useSpeechCapture(speakLang, false, { engine: 'server', context: () => lastTutorRef.current });
  const ready = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(load());
    ready.current = true;
  }, []);
  useEffect(() => {
    if (ready.current) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
  }, [messages]);
  useEffect(() => {
    if (open) bottom.current?.scrollIntoView({ block: 'end' });
  }, [open, messages.length, loading]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sendText = async (rawBody: string): Promise<string | null> => {
    const body = rawBody.trim();
    if (!body || loading) return null;
    const next: Msg[] = [...messages, { role: 'user', text: body }];
    setMessages(next);
    setText('');
    setFromMic(false);
    setError('');
    setLoading(true);
    let replied: string | null = null;
    try {
      const res = await communicationApi.chat('tutor', next.map(({ role, text }) => ({ role, text })));
      const fix = res.feedback?.correction?.trim();
      replied = res.reply;
      setMessages((prev) => {
        const out = [...prev];
        // the correction belongs under the learner's own message
        if (fix) out[out.length - 1] = { ...out[out.length - 1], correction: fix, tip: res.feedback?.tip };
        return [...out, { role: 'model', text: res.reply, textVi: res.replyVi }];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra. Bạn thử lại nhé.');
    } finally {
      setLoading(false);
    }
    return replied;
  };

  const call = useVoiceCall(speech, sendText);
  const lastTutor = [...messages].reverse().find((m) => m.role === 'model');
  useEffect(() => {
    lastTutorRef.current = lastTutor?.text;
  });

  // What the microphone heard goes into the box, so it can be fixed before sending.
  useEffect(() => {
    if (speech.finalTranscript && call.state === 'off') {
      setText(speech.finalTranscript.slice(0, 1000));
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

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    void sendText(text);
  };

  const speakOut = (sentence: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sentence);
    utter.lang = 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="floating-chat-root fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6">
      {open && (
        <section
          role="dialog"
          aria-label="Chat với gia sư AI"
          className="mb-3.5 flex h-[min(36rem,76vh)] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.28)] animate-fade-up"
        >
          {/* Header */}
          <header className="flex items-center gap-3 border-b border-[var(--border)] bg-gradient-to-r from-[var(--brand)] to-[var(--brand-hover)] px-4 py-3.5 text-[var(--on-brand)]">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
              <Bot className="h-5 w-5" aria-hidden />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--brand)] bg-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold leading-tight">Gia sư AI</div>
              <div className="mt-0.5 text-[11px] opacity-85">Hỏi bài hoặc luyện nói tiếng Anh</div>
            </div>
            {call.canCall && (
              <button
                type="button"
                onClick={call.start}
                disabled={call.state !== 'off' || loading || practiceIdx !== null}
                title="Gọi thoại với gia sư AI"
                aria-label="Gọi thoại với gia sư AI"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25 disabled:opacity-50 cursor-pointer"
              >
                <Phone className="h-4 w-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => { setMessages([GREETING]); setFlipped(new Set()); setError(''); }}
              title="Bắt đầu cuộc trò chuyện mới"
              aria-label="Làm mới cuộc trò chuyện"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng"
              className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {call.state !== 'off' && (
            <div className="flex flex-1 flex-col items-center justify-between gap-4 bg-[var(--bg-base)]/40 px-5 py-6 text-center" role="status" aria-live="polite" data-testid="call-view">
              <div className="flex flex-1 flex-col items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={call.state === 'speaking' ? call.interrupt : undefined}
                  aria-label={call.state === 'speaking' ? 'Ngắt lời gia sư để nói' : 'Gia sư AI'}
                  title={call.state === 'speaking' ? 'Bấm để ngắt lời' : undefined}
                  className={`relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-hover)] text-[var(--on-brand)] shadow-lg ${call.state === 'speaking' ? 'cursor-pointer' : 'cursor-default'}`}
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
                    <Volume2 className="h-10 w-10" aria-hidden />
                  ) : (
                    <Mic className="h-10 w-10" aria-hidden />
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
                    : call.state === 'review'
                      ? 'Máy nghe được câu này. Đúng chưa?'
                    : call.state === 'thinking'
                      ? 'Gia sư đang suy nghĩ...'
                      : 'Gia sư đang nói (bấm vào vòng tròn để ngắt lời)'}
                </p>
                {call.state === 'review' && (
                  <div className="w-full space-y-2.5 text-left" data-testid="call-review">
                    <label htmlFor="call-draft" className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Máy nghe được (sửa nếu sai)</label>
                    <textarea
                      id="call-draft"
                      rows={3}
                      value={call.draft}
                      onFocus={call.holdReview}
                      onChange={(e) => { call.holdReview(); call.setDraft(e.target.value.slice(0, 1000)); }}
                      className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--brand)]"
                    />
                    {!call.held && (
                      <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div className="h-full origin-left rounded-full bg-[var(--brand)]" style={{ animation: `review-countdown ${REVIEW_MS}ms linear forwards` }} />
                      </div>
                    )}
                    <p className="text-xs text-[var(--text-muted)]">{call.held ? 'Đã dừng đếm. Bấm Gửi khi sẵn sàng.' : 'Sẽ tự gửi sau vài giây. Bấm vào ô để sửa trước.'}</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => call.deliver()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-xs font-extrabold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]"><Send className="h-3.5 w-3.5" aria-hidden /> Gửi</button>
                      <button type="button" onClick={call.retry} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Mic className="h-3.5 w-3.5" aria-hidden /> Nói lại</button>
                      {speech.recordingUrl && (
                        <button type="button" onClick={hearMyself} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Headphones className="h-3.5 w-3.5" aria-hidden /> Nghe lại giọng tôi</button>
                      )}
                    </div>
                  </div>
                )}
                {call.heard && call.state !== 'review' && (
                  <p className="max-w-full rounded-2xl bg-[var(--brand)]/10 px-3.5 py-2 text-sm text-[var(--text-primary)]"><span className="font-bold">Bạn:</span> {call.heard}</p>
                )}
                {call.state !== 'listening' && call.state !== 'review' && lastTutor && (
                  <div className="max-h-32 max-w-full overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2 text-left text-sm text-[var(--text-primary)]">
                    <p>{lastTutor.text}</p>
                    {lastTutor.textVi && VIETNAMESE.test(call.heard) && <p className="mt-1 text-xs text-[var(--text-secondary)]">{lastTutor.textVi}</p>}
                  </div>
                )}
                {(call.notice || error) && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">{call.notice || error}</p>}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={call.finishTalking}
                  disabled={call.state !== 'listening' || !speech.isRecording}
                  className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] disabled:opacity-40 cursor-pointer"
                >
                  Nói xong
                </button>
                <button
                  type="button"
                  onClick={call.end}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
                >
                  <PhoneOff className="h-4 w-4" aria-hidden /> Kết thúc
                </button>
              </div>
            </div>
          )}

          {call.state === 'off' && (
            <>
            {/* Messages */}
            <div className="flex-1 space-y-3.5 overflow-y-auto bg-[var(--bg-base)]/40 p-3.5" aria-live="polite">
              {messages.map((m, i) => {
                // A learner who asked in Vietnamese is shown the Vietnamese answer straight away.
                const viOpen = (m.role === 'model' && !!m.textVi && VIETNAMESE.test(messages[i - 1]?.text ?? '')) !== flipped.has(i);
                return (
                  <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`flex max-w-[88%] items-end gap-2 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                      {m.role === 'model' && (
                        <span className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-text)]">
                          <Bot className="h-3.5 w-3.5" aria-hidden />
                        </span>
                      )}
                      <div
                        className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                          m.role === 'user'
                            ? 'rounded-br-sm bg-[var(--brand)] text-[var(--on-brand)]'
                            : 'rounded-bl-sm border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)]'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>

                    {m.correction && (
                      <div className="mt-1.5 max-w-[85%] rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200">
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                          <Sparkles className="h-3 w-3 shrink-0" aria-hidden /> Nên nói:
                        </span>{' '}
                        <b className="font-bold">{m.correction}</b>
                        {m.tip ? <span className="opacity-90"> — {m.tip}</span> : ''}
                        {practiceIdx !== i && (
                          <button
                            type="button"
                            onClick={() => { if (speech.isRecording) void speech.toggle(); setPracticeIdx(i); }}
                            className="ml-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                          >
                            <Mic className="h-3 w-3" aria-hidden /> Đọc lại câu này
                          </button>
                        )}
                      </div>
                    )}
                    {m.correction && practiceIdx === i && (
                      <ReadAgainPanel target={m.correction} onListen={speakOut} onClose={() => setPracticeIdx(null)} />
                    )}

                    {m.role === 'model' && (
                      <div className="mt-1.5 flex items-center gap-2 pl-9">
                        <button
                          type="button"
                          onClick={() => speakOut(m.text)}
                          title="Nghe phát âm"
                          aria-label="Nghe phát âm"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" aria-hidden /> Nghe
                        </button>
                        {m.textVi && (
                          <button
                            type="button"
                            onClick={() => setFlipped((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; })}
                            className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-text)] hover:border-[var(--brand)] cursor-pointer"
                          >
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

              {/* Quick starter suggestions on fresh chat */}
              {messages.length === 1 && !loading && (
                <div className="flex flex-wrap gap-1.5 pl-9 pt-1">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendText(q)}
                      className="rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)] cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {loading && (
                <div className="flex items-end gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-text)]">
                    <Bot className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-3">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)] [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-muted)]" />
                  </div>
                </div>
              )}
              {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
              <div ref={bottom} />
            </div>

            {(speech.isRecording || speech.isTranscribing || speech.error) && (
              <p role="status" className={`flex items-center gap-2 border-t border-[var(--border)] bg-[var(--bg-card)] px-4 pt-2 text-xs font-semibold ${speech.error && !speech.isRecording && !speech.isTranscribing ? 'text-rose-600' : 'text-[var(--brand-text)]'}`}>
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
              <div data-testid="mic-check" className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg-card)] px-3 pt-2 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Máy nghe được câu này. Sai thì sửa hoặc nói lại.</span>
                {speech.recordingUrl && (
                  <button type="button" onClick={hearMyself} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Headphones className="h-3 w-3" aria-hidden /> Nghe lại</button>
                )}
                <button type="button" onClick={sayAgain} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Mic className="h-3 w-3" aria-hidden /> Nói lại</button>
              </div>
            )}

            {/* Input Bar */}
            <form onSubmit={send} className="border-t border-[var(--border)] bg-[var(--bg-card)] p-3">
              <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5 focus-within:border-[var(--brand)] focus-within:bg-[var(--bg-card)]">
                <button
                  type="button"
                  onClick={() => setSpeakLang((l) => (l === 'en' ? 'vi' : 'en'))}
                  disabled={speech.isRecording || speech.isTranscribing}
                  aria-label={`Ngôn ngữ nói: ${speakLang === 'en' ? 'tiếng Anh (EN)' : 'tiếng Việt (VN)'}. Bấm để đổi`}
                  title="Bấm để đổi ngôn ngữ nói (EN / VN)"
                  className={`min-w-[2.4rem] shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold shadow-xs transition-all hover:brightness-105 disabled:opacity-40 cursor-pointer ${
                    speakLang === 'en'
                      ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                      : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {speakLang === 'en' ? 'EN' : 'VN'}
                </button>
                <button
                  type="button"
                  onClick={speech.toggle}
                  disabled={!speech.supported || speech.isTranscribing || practiceIdx !== null}
                  aria-label={speech.isRecording ? 'Dừng ghi âm' : 'Nói bằng micro'}
                  title={speech.supported ? 'Nói bằng micro' : 'Trình duyệt này không ghi âm được'}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40 cursor-pointer ${
                    speech.isRecording
                      ? 'animate-pulse bg-rose-600 text-white'
                      : 'text-[var(--brand-text)] hover:bg-[var(--brand-light)]'
                  }`}
                >
                  {speech.isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-4 w-4" />}
                </button>
                <input
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={1000}
                  placeholder="Nhập tin nhắn…"
                  aria-label="Tin nhắn"
                  className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !text.trim()}
                  aria-label="Gửi"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--on-brand)] shadow-sm transition-all hover:bg-[var(--brand-hover)] disabled:bg-[var(--bg-muted)] disabled:text-[var(--text-muted)] disabled:shadow-none cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
            </>
          )}
        </section>
      )}

      {/* Floating Launcher Button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Đóng chat' : 'Mở chat với gia sư AI'}
          aria-expanded={open}
          title="Gia sư AI"
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-hover)] text-[var(--on-brand)] shadow-[0_12px_28px_-6px_rgba(0,0,0,0.35)] ring-4 ring-[var(--bg-card)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer"
        >
          {open ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6 transition-transform group-hover:scale-110" />}
          {!open && (
            <span className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-card)] bg-emerald-400" />
          )}
        </button>
      </div>
    </div>
  );
}
