"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowLeft, AudioLines, Bookmark, Check, CheckCircle2, Circle, Languages, Lightbulb, Loader2, Mic, RotateCcw, Send,
  SlidersHorizontal, Square, Volume2, MessagesSquare,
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
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { getLanguageInfo, READING_KEY } from '@/lib/languages';
import { conversationKey } from '@/lib/communication/conversationKey';
import { useSpeechCapture } from '../useSpeechCapture';
import { focusRing, primaryButton } from '../dictation/PracticeParts';
import { SCENARIO_ICONS } from './ScenarioList';
import { ConversationSummary } from './ConversationSummary';
import { useVoiceConversation } from './useVoiceConversation';
import { VoiceBar } from './VoiceBar';

const RATES = [0.85, 1, 1.15];
const PREFS_KEY = 'communication:voice';
const owner = () => currentOwner(window.localStorage, window.sessionStorage);
const clock = (t: number) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
const iconButton = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ${focusRing}`;

export function ConversationSession({ scenario, onExit }: { scenario: Scenario; onExit: () => void }) {
  const t = useT();
  const Icon = SCENARIO_ICONS[scenario.id] ?? MessagesSquare;
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [rate, setRate] = useState(1);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [translated, setTranslated] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});
  const [finished, setFinished] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  // hands-free talk needs a quick, good ear: the server's first, the model on this device if it cannot
  const handsFree = useRef(false);
  const lastHeard = useRef<string | undefined>(undefined);
  // the key on the screen is remounted when the course changes, so these hold for the whole talk
  const { currentLanguage: language } = useAuth();
  const languageName = getLanguageInfo(language).name;
  const languagePhrase = t(languageName.replace(/^Tiếng\s+/i, 'tiếng '));
  const storeKey = conversationKey(language, scenario.id);
  const speech = useSpeechCapture(language, false, {
    get engine() {
      return handsFree.current ? ('server' as const) : ('local' as const);
    },
    context: () => lastHeard.current,
  });
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsButtonRef = useRef<HTMLButtonElement>(null);
  // Bumped when the conversation is restarted or left, so a late reply is dropped instead of appearing or being read out.
  const generation = useRef(0);
  const voiceRate = useRef(1);
  const started = useRef(false);

  useEffect(() => {
    voiceRate.current = rate;
  }, [rate]);

  const speak = useCallback(async (text: string, id: string) => {
    stopSpeech();
    setSpeakingId(id);
    await speakText(text, language, voiceRate.current);
    setSpeakingId((current) => (current === id ? null : current));
  }, [language]);

  /** Asks for the AI's turn after `base` (which is empty for the greeting). */
  const ask = useCallback(
    async (base: Conversation) => {
      const mine = ++generation.current;
      setError(null);
      setWaiting(true);
      try {
        const reply = await communicationApi.chat(scenario.id, toApiMessages(base.messages), language);
        if (mine !== generation.current) return;
        const id = timeId('ai');
        setConversation(applyReply(base, reply, id, Date.now()));
        speak(reply.reply, id);
      } catch (err) {
        if (mine !== generation.current) return;
        // Nothing is made up on the AI's behalf: the learner's message stays, marked as not answered.
        setError(errorMessage(err, t('Trợ lý AI chưa trả lời được.')));
        setConversation({ ...base, messages: base.messages.map((m, i) => (i === base.messages.length - 1 && m.role === 'user' ? { ...m, failed: true } : m)) });
      } finally {
        if (mine === generation.current) setWaiting(false);
      }
    },
    [scenario.id, speak, language, t],
  );

  // Continue an earlier conversation, or ask for the greeting. Runs once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    try {
      const prefs = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}');
      if (RATES.includes(prefs.rate)) {
        setRate(prefs.rate);
        voiceRate.current = prefs.rate; // before the greeting is read out
      }
    } catch {
      /* defaults */
    }
    const earlier = loadConversation(window.localStorage, owner(), storeKey);
    if (earlier) setConversation(earlier);
    else ask(emptyConversation());
  }, [storeKey, ask]);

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
    saveConversation(window.localStorage, owner(), storeKey, conversation);
  }, [conversation, storeKey]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [conversation.messages, waiting, finished]);

  useEffect(() => {
    if (finished) return;
    document.documentElement.dataset.hideFloatingChat = 'true';
    return () => {
      delete document.documentElement.dataset.hideFloatingChat;
    };
  }, [finished]);

  // Both columns reach the bottom of the screen, whatever navigation sits above them.
  useEffect(() => {
    const columns = columnsRef.current;
    const header = headerRef.current;
    if (!columns || !header) return;
    const measure = () => {
      // offsetTop, not getBoundingClientRect: the entrance animation and the scroll position must not count
      let top = 0;
      for (let el: HTMLElement | null = columns; el; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
      columns.style.setProperty('--columns-top', `${top}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [finished]);

  // What the microphone heard goes into the box, so it can be fixed before sending.
  useEffect(() => {
    if (speech.finalTranscript && !handsFree.current) {
      setDraft(speech.finalTranscript.slice(0, MAX_MESSAGE_CHARS));
      inputRef.current?.focus();
    }
  }, [speech.finalTranscript]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [conversation.messages.length, waiting]);

  useEffect(() => {
    if (!optionsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (optionsRef.current && e.target instanceof Node && !optionsRef.current.contains(e.target)) {
        setOptionsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOptionsOpen(false);
        optionsButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [optionsOpen]);

  const remember = (value: number) => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ rate: value }));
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
    clearConversation(window.localStorage, owner(), storeKey);
    setConversation(emptyConversation());
    setDraft('');
    setTranslated({});
    setFinished(false);
    ask(emptyConversation());
  };

  const saveWord = async (word: Word) => {
    setSaved((s) => ({ ...s, [word.word]: 'saving' }));
    try {
      await myVocabApi.addMyWord({ word: word.word, meaning: word.meaning, [READING_KEY[language]]: word.ipa || undefined, language, notes: t('Giao tiếp AI: {title}', { title: t(scenario.title) }) });
      setSaved((s) => ({ ...s, [word.word]: 'saved' }));
    } catch {
      setSaved((s) => ({ ...s, [word.word]: 'error' }));
    }
  };

  const record = () => {
    stopSpeech();
    speech.toggle();
  };

  const voice = useVoiceConversation({
    speech,
    thinking: waiting,
    speaking: speakingId !== null,
    blocked: !!error,
    onSay: send,
    onVoiceLost: () => setSpeakingId(null),
  });
  useEffect(() => {
    handsFree.current = voice.on;
    // the server takes a hint of at most 1000 characters
    lastHeard.current = conversation.messages.findLast((m) => m.role !== 'user')?.text.slice(0, 1000);
  });

  if (finished) {
    return (
      <ConversationSummary
        scenario={scenario}
        conversation={conversation}
        onContinue={() => setFinished(false)}
        onRestart={restart}
        onExit={() => {
          clearConversation(window.localStorage, owner(), storeKey);
          onExit();
        }}
      />
    );
  }

  const micStatus = speech.isRecording
    ? t('Đang ghi âm. Bấm nút vuông khi nói xong.')
    : speech.isTranscribing
      ? speech.modelStatus === 'loading'
        ? speech.modelProgress
          ? t('Đang tải bộ nhận giọng nói lần đầu ({progress}%)...', { progress: Math.round(speech.modelProgress) })
          : t('Đang tải bộ nhận giọng nói lần đầu...')
        : t('Đang chuyển giọng nói thành chữ...')
      : null;

  return (
    <div className="mx-auto w-full max-w-[1300px] animate-fade-up space-y-4">
      <header ref={headerRef} className={`${card} flex items-center justify-between gap-3 px-3 py-2.5`}>
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onExit} aria-label={t('Quay lại danh sách tình huống')} className={iconButton}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold text-[var(--text-primary)]">
              {t(scenario.title)} <span className="ml-1 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-bold text-[var(--text-secondary)]">{scenario.level}</span>
            </h1>
            <p className="truncate text-xs text-[var(--text-muted)]">{t('Vai AI: {role}', { role: scenario.role })}</p>
          </div>
        </div>
        <div ref={optionsRef} className="relative shrink-0">
          <button
            ref={optionsButtonRef}
            type="button"
            onClick={() => setOptionsOpen((open) => !open)}
            aria-label={t('Tuỳ chọn cuộc trò chuyện')}
            aria-expanded={optionsOpen}
            aria-haspopup="true"
            className={`${iconButton} ${optionsOpen ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : ''}`}
          >
            <SlidersHorizontal className="h-5 w-5" />
          </button>
          {optionsOpen && (
            <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 shadow-lg">
              <div className="space-y-1.5">
                <p className="px-1 text-xs font-semibold text-[var(--text-secondary)]">{t('Tốc độ giọng AI')}</p>
                <div role="group" aria-label={t('Tốc độ giọng AI')} className="grid grid-cols-3 rounded-full bg-[var(--bg-subtle)] p-1">
                  {RATES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={rate === r}
                      onClick={() => {
                        setRate(r);
                        voiceRate.current = r;
                        remember(r);
                      }}
                      className={`min-h-8 rounded-full px-2.5 text-xs font-bold tabular-nums ${focusRing} ${rate === r ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-sm' : 'text-[var(--text-secondary)]'}`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2.5 border-t border-[var(--border)] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    restart();
                  }}
                  aria-label={t('Bắt đầu lại cuộc trò chuyện')}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('Bắt đầu lại')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div ref={columnsRef} className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:items-start">
        <section aria-label={t('Cuộc trò chuyện')} className={`${card} flex h-[calc(100dvh-var(--columns-top,11rem)-6rem)] min-h-[420px] min-w-0 flex-col overflow-hidden md:h-[calc(100dvh-var(--columns-top,11rem)-2.5rem)]`}>
          <div ref={listRef} role="log" aria-live="polite" className="hide-scrollbar flex flex-1 flex-col overflow-y-auto p-4 md:p-6">
            {/* my-auto centres a short conversation under its introduction, and still lets a long one scroll */}
            <div className="my-auto shrink-0 space-y-4">
            <div className="mx-auto flex max-w-sm shrink-0 flex-col items-center gap-2 px-2 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                <Icon className="h-6 w-6" />
              </span>
              <p className="text-sm font-bold text-[var(--text-primary)]">{t(scenario.desc)}</p>
              <p className="text-xs text-[var(--text-secondary)]">{t('Bấm mic để nói, hoặc gõ câu trả lời bằng {language}. Muốn nói rảnh tay thì bấm Trò chuyện.', { language: languagePhrase })}</p>
            </div>
            {conversation.messages.map((m) => {
              const mine = m.role === 'user';
              return (
                <div key={m.id} className={`flex flex-col gap-1.5 ${mine ? 'items-end' : 'items-start'}`}>
                  <p className="px-1 text-[11px] font-semibold text-[var(--text-muted)]">{mine ? t('Bạn') : scenario.role} · {clock(m.time)}</p>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed sm:max-w-[75%] ${
                      mine
                        ? m.failed
                          ? 'rounded-tr-sm border border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-100'
                          : 'rounded-tr-sm bg-[var(--brand)] text-[var(--text-inverse)]'
                        : 'rounded-tl-sm bg-[var(--bg-muted)] text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="break-words">{m.text}</p>
                    {!mine && translated[m.id] && m.textVi && <p className="mt-2 border-t border-[var(--border)] pt-2 text-sm text-[var(--text-secondary)]">{m.textVi}</p>}
                    {!mine && (
                      <div className="mt-2 flex gap-4 text-xs font-semibold">
                        <button type="button" onClick={() => speak(m.text, m.id)} className={`inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full text-[var(--brand-text)] transition-colors hover:text-rose-600 ${focusRing}`}>
                          <Volume2 className={`h-3.5 w-3.5 ${speakingId === m.id ? 'animate-pulse' : ''}`} /> {speakingId === m.id ? t('Đang đọc') : t('Nghe')}
                        </button>
                        {m.textVi && (
                          <button type="button" aria-pressed={!!translated[m.id]} onClick={() => setTranslated((prev) => ({ ...prev, [m.id]: !prev[m.id] }))} className={`inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full text-[var(--text-secondary)] transition-colors hover:text-rose-600 ${focusRing}`}>
                            <Languages className="h-3.5 w-3.5" /> {translated[m.id] ? t('Ẩn nghĩa') : t('Dịch nghĩa')}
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
                          <span>{t('Nói tự nhiên hơn:')} <strong>{m.feedback.correction}</strong></span>
                        </p>
                      )}
                      {m.feedback.tip && <p className="mt-1 pl-6 text-xs">{m.feedback.tip}</p>}
                    </div>
                  )}
                </div>
              );
            })}
            {waiting && (
              <p role="status" className="inline-flex items-center gap-2 rounded-2xl bg-[var(--bg-muted)] px-4 py-3 text-sm text-[var(--text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" /> {t('{role} đang trả lời...', { role: scenario.role })}
              </p>
            )}
            {error && !waiting && (
              <div role="alert" className="flex flex-wrap items-center justify-end gap-2 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
                <button type="button" onClick={retry} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose-300 px-3 font-bold ${focusRing}`}>
                  <RotateCcw className="h-3.5 w-3.5" /> {t('Thử lại')}
                </button>
              </div>
            )}
            </div>
          </div>

          {conversation.suggestions.length > 0 && !waiting && (
            <div className="hide-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-t border-[var(--border)] px-4 py-2">
              <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)]">{t('Gợi ý:')}</span>
              {conversation.suggestions.map((s) => (
                <button
                  key={s.en}
                  type="button"
                  onClick={() => {
                    setDraft(s.en);
                    inputRef.current?.focus();
                  }}
                  className={`flex shrink-0 flex-col items-start rounded-2xl border border-[var(--border)] px-3 py-1.5 text-left hover:bg-[var(--brand-light)] ${focusRing}`}
                >
                  <span className="text-sm font-semibold text-[var(--brand-text)]">{s.en}</span>
                  {s.vi && <span className="text-xs text-[var(--text-secondary)]">{s.vi}</span>}
                </button>
              ))}
            </div>
          )}

          <div className="shrink-0 border-t border-[var(--border)] p-3">
            {voice.on ? (
              <VoiceBar speech={speech} voice={voice} thinking={waiting} speaking={speakingId !== null} blocked={!!error} role={scenario.role} />
            ) : (
            <>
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
                aria-label={speech.isRecording ? t('Dừng ghi âm') : t('Nói bằng micro')}
                title={speech.supported ? undefined : t('Trình duyệt này không ghi âm được')}
                className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-default disabled:opacity-40 ${focusRing} ${speech.isRecording ? 'animate-pulse bg-rose-600 text-white' : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'}`}
              >
                {speech.isRecording ? <Square className="h-5 w-5 fill-current" /> : <Mic className="h-6 w-6" />}
              </button>
              <input
                ref={inputRef}
                value={draft}
                maxLength={MAX_MESSAGE_CHARS}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.shiftKey || e.nativeEvent.isComposing)) {
                    e.preventDefault();
                  }
                }}
                aria-label={t('Câu trả lời của bạn bằng {language}', { language: languagePhrase })}
                placeholder={t('Nói hoặc gõ bằng {language}...', { language: languagePhrase })}
                className="h-12 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-[15px] text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15"
              />
              <button
                type="submit"
                disabled={!draft.trim() || waiting}
                aria-label={t('Gửi')}
                className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:cursor-default disabled:opacity-40 ${focusRing}`}
              >
                <Send className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={voice.begin}
                disabled={!speech.supported}
                aria-label={t('Trò chuyện bằng giọng nói')}
                title={t('Nói chuyện rảnh tay với AI')}
                className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:cursor-default disabled:opacity-40 ${focusRing}`}
              >
                <AudioLines className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
            </>
            )}
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-3 lg:h-[calc(100dvh-var(--columns-top,11rem)-2.5rem)] lg:min-h-[420px]">
          <div className="hide-scrollbar space-y-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:rounded-[24px]">
          <div className={`${card} p-5`}>
            <h2 className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
              {t('Nhiệm vụ')} <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-xs text-[var(--brand-text)]">{conversation.goals.length}/3</span>
            </h2>
            <ul className="mt-3 space-y-2">
              {scenario.goals.map((goal, i) => {
                const done = conversation.goals.includes(i);
                return (
                  <li key={goal} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${done ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'}`}>
                    {done ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-label={t('Đã đạt')} /> : <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-label={t('Chưa đạt')} />}
                    {t(goal)}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`${card} p-5`}>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">{t('Từ vựng hữu ích')}</h2>
            {conversation.words.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('Từ hay sẽ hiện ở đây khi bạn trò chuyện.')}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {conversation.words.map((w) => (
                  <li key={w.word} className="flex items-start gap-2 rounded-xl bg-[var(--bg-muted)] p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {w.word} <span className="font-normal text-[var(--text-muted)]">{w.ipa}</span>
                      </p>
                      <p className="text-sm text-[var(--text-secondary)]">{w.meaning}</p>
                      {saved[w.word] === 'error' && <p role="alert" className="text-xs text-rose-600">{t('Chưa lưu được.')}</p>}
                    </div>
                    <button type="button" onClick={() => speakText(w.word, language, 0.9)} aria-label={t('Nghe {word}', { word: w.word })} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--bg-card)] ${focusRing}`}>
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => saveWord(w)}
                      disabled={saved[w.word] === 'saving' || saved[w.word] === 'saved'}
                      aria-label={saved[w.word] === 'saved' ? t('Đã lưu {word}', { word: w.word }) : t('Lưu {word} vào Sổ tay', { word: w.word })}
                      title={saved[w.word] === 'saved' ? t('Đã lưu vào Sổ tay') : t('Lưu vào Sổ tay')}
                      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--bg-card)] disabled:cursor-default ${focusRing} ${saved[w.word] === 'saved' ? 'text-emerald-600' : 'text-[var(--text-secondary)]'}`}
                    >
                      {saved[w.word] === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : saved[w.word] === 'saved' ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          </div>

          <div className={`${card} shrink-0 space-y-1.5 p-3`}>
            <button type="button" onClick={() => { voice.end(); setFinished(true); }} disabled={spokenTurns(conversation) === 0} aria-describedby={spokenTurns(conversation) === 0 ? 'finish-hint' : undefined} className={`${primaryButton} w-full`}>
              {t('Kết thúc và xem tổng kết')}
            </button>
            {spokenTurns(conversation) === 0 && (
              <p id="finish-hint" className="text-center text-xs font-semibold text-[var(--text-secondary)]">{t('Trả lời ít nhất một câu để xem tổng kết.')}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
