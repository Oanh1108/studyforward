"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowLeft, Bookmark, Check, CheckCircle2, Circle, Languages, Lightbulb, Loader2, Mic, RotateCcw, Send,
  Square, Volume2, VolumeX, MessagesSquare,
} from 'lucide-react';
import {
  MAX_MESSAGE_CHARS, applyReply, clearConversation, emptyConversation, loadConversation, saveConversation, spokenTurns,
  toApiMessages, type Conversation, type Message, type Scenario, type Word,
} from '@/lib/communication/conversation';
import { communicationApi } from '@/lib/communicationApi';
import { myVocabApi } from '@/lib/myVocabApi';
import { currentOwner } from '@/lib/dictation/owner';
import { errorMessage } from '@/lib/errors';
import { timeId } from '@/lib/ids';
import { speakText, stopSpeech } from '../speechHelper';
import { useSpeechCapture } from '../useSpeechCapture';
import { focusRing, primaryButton } from '../dictation/PracticeParts';
import { SCENARIO_ICONS } from './ScenarioList';
import { ConversationSummary } from './ConversationSummary';

const RATES = [0.85, 1, 1.15];
const PREFS_KEY = 'communication:voice';
const owner = () => currentOwner(window.localStorage, window.sessionStorage);
const clock = (t: number) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
const iconButton = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`;

export function ConversationSession({ scenario, onExit }: { scenario: Scenario; onExit: () => void }) {
  const Icon = SCENARIO_ICONS[scenario.id] ?? MessagesSquare;
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [voiceOn, setVoiceOn] = useState(true);
  const [rate, setRate] = useState(1);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [translated, setTranslated] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});
  const [finished, setFinished] = useState(false);

  const speech = useSpeechCapture('en');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Bumped when the conversation is restarted or left, so a late reply is dropped instead of appearing or being read out.
  const generation = useRef(0);
  const voice = useRef({ on: true, rate: 1 });
  const started = useRef(false);

  useEffect(() => {
    voice.current = { on: voiceOn, rate };
  }, [voiceOn, rate]);

  const speak = useCallback(async (text: string, id: string) => {
    stopSpeech();
    setSpeakingId(id);
    await speakText(text, 'en', voice.current.rate);
    setSpeakingId((current) => (current === id ? null : current));
  }, []);

  /** Asks for the AI's turn after `base` (which is empty for the greeting). */
  const ask = useCallback(
    async (base: Conversation) => {
      const mine = ++generation.current;
      setError(null);
      setWaiting(true);
      try {
        const reply = await communicationApi.chat(scenario.id, toApiMessages(base.messages));
        if (mine !== generation.current) return;
        const id = timeId('ai');
        setConversation(applyReply(base, reply, id, Date.now()));
        if (voice.current.on) speak(reply.reply, id);
      } catch (err) {
        if (mine !== generation.current) return;
        // Nothing is made up on the AI's behalf: the learner's message stays, marked as not answered.
        setError(errorMessage(err, 'Trợ lý AI chưa trả lời được.'));
        setConversation({ ...base, messages: base.messages.map((m, i) => (i === base.messages.length - 1 && m.role === 'user' ? { ...m, failed: true } : m)) });
      } finally {
        if (mine === generation.current) setWaiting(false);
      }
    },
    [scenario.id, speak],
  );

  // Continue an earlier conversation, or ask for the greeting. Runs once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    try {
      const prefs = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}');
      if (typeof prefs.on === 'boolean') setVoiceOn(prefs.on);
      if (RATES.includes(prefs.rate)) setRate(prefs.rate);
      voice.current = { on: prefs.on ?? true, rate: RATES.includes(prefs.rate) ? prefs.rate : 1 };
    } catch {
      /* defaults */
    }
    const earlier = loadConversation(window.localStorage, owner(), scenario.id);
    if (earlier) setConversation(earlier);
    else ask(emptyConversation());
  }, [scenario.id, ask]);

  // Leaving the screen silences the AI and drops whatever is still on its way.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopSpeech();
      // deferred: in development React mounts twice, and the first mount's reply must survive that
      setTimeout(() => {
        if (!alive.current) {
          generation.current++;
          stopSpeech();
        }
      }, 0);
    };
  }, []);

  useEffect(() => {
    saveConversation(window.localStorage, owner(), scenario.id, conversation);
  }, [conversation, scenario.id]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [conversation.messages, waiting, finished]);

  // What the microphone heard goes into the box, so it can be fixed before sending.
  useEffect(() => {
    if (speech.finalTranscript) {
      setDraft(speech.finalTranscript.slice(0, MAX_MESSAGE_CHARS));
      inputRef.current?.focus();
    }
  }, [speech.finalTranscript]);

  const remember = (on: boolean, value: number) => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ on, rate: value }));
    } catch {
      /* not remembered, still applied */
    }
  };

  const last = conversation.messages.at(-1);
  const unanswered = last?.role === 'user' && !!last.failed;

  const send = (value: string) => {
    const text = value.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!text || waiting) return;
    stopSpeech();
    const message: Message = { id: timeId('me'), role: 'user', text, time: Date.now() };
    // A message that never got an answer is replaced by the new one.
    const kept = unanswered ? conversation.messages.slice(0, -1) : conversation.messages;
    const base = { ...conversation, messages: [...kept, message], suggestions: [] };
    setConversation(base);
    setDraft('');
    ask(base);
  };

  const retry = () => {
    if (waiting) return;
    ask({ ...conversation, messages: conversation.messages.map((m) => ({ ...m, failed: false })) });
  };

  const restart = () => {
    stopSpeech();
    clearConversation(window.localStorage, owner(), scenario.id);
    setConversation(emptyConversation());
    setDraft('');
    setTranslated({});
    setFinished(false);
    ask(emptyConversation());
  };

  const saveWord = async (word: Word) => {
    setSaved((s) => ({ ...s, [word.word]: 'saving' }));
    try {
      await myVocabApi.addMyWord({ word: word.word, meaning: word.meaning, ipa: word.ipa || undefined, language: 'en', notes: `Giao tiếp AI: ${scenario.title}` });
      setSaved((s) => ({ ...s, [word.word]: 'saved' }));
    } catch {
      setSaved((s) => ({ ...s, [word.word]: 'error' }));
    }
  };

  const record = () => {
    stopSpeech();
    speech.toggle();
  };

  if (finished) {
    return (
      <ConversationSummary
        scenario={scenario}
        conversation={conversation}
        onContinue={() => setFinished(false)}
        onRestart={restart}
        onExit={() => {
          clearConversation(window.localStorage, owner(), scenario.id);
          onExit();
        }}
      />
    );
  }

  const micStatus = speech.isRecording
    ? 'Đang ghi âm. Bấm nút vuông khi nói xong.'
    : speech.isTranscribing
      ? speech.modelStatus === 'loading'
        ? `Đang tải bộ nhận giọng nói lần đầu${speech.modelProgress ? ` (${Math.round(speech.modelProgress)}%)` : ''}...`
        : 'Đang chuyển giọng nói thành chữ...'
      : null;

  return (
    <div className="mx-auto w-full max-w-[1300px] animate-fade-up space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onExit} aria-label="Quay lại danh sách tình huống" className={iconButton}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold text-[var(--text-primary)]">
              {scenario.title} <span className="ml-1 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-bold text-[var(--text-secondary)]">{scenario.level}</span>
            </h1>
            <p className="truncate text-xs text-[var(--text-muted)]">Vai AI: {scenario.role}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={voiceOn}
            onClick={() => {
              if (voiceOn) stopSpeech();
              setVoiceOn(!voiceOn);
              remember(!voiceOn, rate);
            }}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-semibold ${focusRing} ${voiceOn ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] text-[var(--text-muted)]'}`}
          >
            {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            <span className="hidden sm:inline">{voiceOn ? 'Giọng AI bật' : 'Giọng AI tắt'}</span>
          </button>
          <div role="group" aria-label="Tốc độ giọng AI" className="flex rounded-full bg-[var(--bg-subtle)] p-1">
            {RATES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rate === r}
                onClick={() => {
                  setRate(r);
                  voice.current.rate = r;
                  remember(voiceOn, r);
                }}
                className={`min-h-8 rounded-full px-2.5 text-xs font-bold tabular-nums ${focusRing} ${rate === r ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
              >
                {r}x
              </button>
            ))}
          </div>
          <button type="button" onClick={restart} aria-label="Bắt đầu lại cuộc trò chuyện" title="Bắt đầu lại" className={iconButton}>
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:items-start">
        <section aria-label="Cuộc trò chuyện" className={`${card} flex h-[calc(100dvh-17rem)] min-h-[420px] min-w-0 flex-col overflow-hidden md:h-[calc(100dvh-14rem)]`}>
          <div ref={listRef} role="log" aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
            {conversation.messages.map((m) => {
              const mine = m.role === 'user';
              return (
                <div key={m.id} className={`flex flex-col gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
                  <p className="px-1 text-[11px] font-semibold text-[var(--text-muted)]">{mine ? 'Bạn' : scenario.role} · {clock(m.time)}</p>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed sm:max-w-[75%] ${
                      mine
                        ? m.failed
                          ? 'rounded-tr-sm border border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                          : 'rounded-tr-sm bg-[var(--brand)] text-[var(--text-inverse)]'
                        : 'rounded-tl-sm bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="break-words">{m.text}</p>
                    {!mine && translated[m.id] && m.textVi && <p className="mt-2 border-t border-[var(--border)] pt-2 text-sm text-[var(--text-secondary)]">{m.textVi}</p>}
                    {!mine && (
                      <div className="mt-2 flex gap-3 text-xs font-semibold">
                        <button type="button" onClick={() => speak(m.text, m.id)} className={`inline-flex min-h-7 items-center gap-1 rounded-full text-[var(--brand-text)] ${focusRing}`}>
                          <Volume2 className={`h-3.5 w-3.5 ${speakingId === m.id ? 'animate-pulse' : ''}`} /> {speakingId === m.id ? 'Đang đọc' : 'Nghe'}
                        </button>
                        {m.textVi && (
                          <button type="button" aria-pressed={!!translated[m.id]} onClick={() => setTranslated((t) => ({ ...t, [m.id]: !t[m.id] }))} className={`inline-flex min-h-7 items-center gap-1 rounded-full text-[var(--text-secondary)] ${focusRing}`}>
                            <Languages className="h-3.5 w-3.5" /> {translated[m.id] ? 'Ẩn nghĩa' : 'Dịch nghĩa'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {m.feedback && (
                    <div className="max-w-[88%] rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 sm:max-w-[75%] dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                      {m.feedback.correction && (
                        <p className="flex gap-2">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                          <span>Nói tự nhiên hơn: <strong>{m.feedback.correction}</strong></span>
                        </p>
                      )}
                      {m.feedback.tip && <p className="mt-1 pl-6 text-xs">{m.feedback.tip}</p>}
                    </div>
                  )}
                </div>
              );
            })}
            {waiting && (
              <p role="status" className="inline-flex items-center gap-2 rounded-2xl bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" /> {scenario.role} đang trả lời...
              </p>
            )}
            {error && !waiting && (
              <div role="alert" className="flex flex-wrap items-center justify-end gap-2 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
                <button type="button" onClick={retry} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose-300 px-3 font-bold ${focusRing}`}>
                  <RotateCcw className="h-3.5 w-3.5" /> Thử lại
                </button>
              </div>
            )}
          </div>

          {conversation.suggestions.length > 0 && !waiting && (
            <div className="hide-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-t border-[var(--border)] px-4 py-2">
              <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)]">Gợi ý:</span>
              {conversation.suggestions.map((s) => (
                <button
                  key={s.en}
                  type="button"
                  title={s.vi}
                  onClick={() => {
                    setDraft(s.en);
                    inputRef.current?.focus();
                  }}
                  className={`shrink-0 rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}
                >
                  {s.en}
                </button>
              ))}
            </div>
          )}

          <div className="shrink-0 border-t border-[var(--border)] p-3">
            {(micStatus || speech.error) && (
              <p role="status" className={`mb-2 flex items-center gap-2 px-1 text-xs font-semibold ${speech.error && !micStatus ? 'text-rose-600' : 'text-[var(--brand-text)]'}`}>
                {speech.isRecording && <span className="h-2 shrink-0 rounded-full bg-rose-500 transition-all" style={{ width: `${8 + Math.min(1, speech.level) * 40}px` }} aria-hidden="true" />}
                {micStatus ?? speech.error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={record}
                disabled={!speech.supported || speech.isTranscribing}
                aria-label={speech.isRecording ? 'Dừng ghi âm' : 'Nói bằng micro'}
                title={speech.supported ? undefined : 'Trình duyệt này không ghi âm được'}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${focusRing} ${speech.isRecording ? 'animate-pulse bg-rose-600 text-white' : 'bg-[var(--brand-light)] text-[var(--brand-text)] hover:brightness-95'}`}
              >
                {speech.isRecording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
              </button>
              <input
                ref={inputRef}
                value={draft}
                maxLength={MAX_MESSAGE_CHARS}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Câu trả lời của bạn bằng tiếng Anh"
                placeholder="Nói hoặc gõ bằng tiếng Anh..."
                className="h-12 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-[15px] text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15"
              />
              <button type="submit" disabled={!draft.trim() || waiting} aria-label="Gửi" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--text-inverse)] hover:brightness-95 disabled:opacity-40 ${focusRing}`}>
                <Send className="h-5 w-5" />
              </button>
            </form>
          </div>
        </section>

        <aside className="min-w-0 space-y-4 lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto">
          <div className={`${card} p-5`}>
            <h2 className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
              Nhiệm vụ <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-xs text-[var(--brand-text)]">{conversation.goals.length}/3</span>
            </h2>
            <ul className="mt-3 space-y-2">
              {scenario.goals.map((goal, i) => {
                const done = conversation.goals.includes(i);
                return (
                  <li key={goal} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${done ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'}`}>
                    {done ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-label="Đã đạt" /> : <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-label="Chưa đạt" />}
                    {goal}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`${card} p-5`}>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Từ vựng hữu ích</h2>
            {conversation.words.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Từ hay sẽ hiện ở đây khi bạn trò chuyện.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {conversation.words.map((w) => (
                  <li key={w.word} className="flex items-start gap-2 rounded-xl bg-[var(--bg-subtle)] p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {w.word} <span className="font-normal text-[var(--text-muted)]">{w.ipa}</span>
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">{w.meaning}</p>
                      {saved[w.word] === 'error' && <p role="alert" className="text-xs text-rose-600">Chưa lưu được.</p>}
                    </div>
                    <button type="button" onClick={() => speakText(w.word, 'en', 0.9)} aria-label={`Nghe ${w.word}`} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--bg-card)] ${focusRing}`}>
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => saveWord(w)}
                      disabled={saved[w.word] === 'saving' || saved[w.word] === 'saved'}
                      aria-label={saved[w.word] === 'saved' ? `Đã lưu ${w.word}` : `Lưu ${w.word} vào sổ từ`}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--bg-card)] ${focusRing} ${saved[w.word] === 'saved' ? 'text-emerald-600' : 'text-[var(--text-secondary)]'}`}
                    >
                      {saved[w.word] === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : saved[w.word] === 'saved' ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button type="button" onClick={() => { stopSpeech(); setFinished(true); }} disabled={spokenTurns(conversation) === 0} className={`${primaryButton} w-full`}>
            Kết thúc và xem tổng kết
          </button>
        </aside>
      </div>
    </div>
  );
}
