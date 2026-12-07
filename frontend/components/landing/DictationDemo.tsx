'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { ArrowRight, Check, RotateCcw, Snail, Volume2, X } from 'lucide-react';
import { checkDictation, type CheckResult } from '@/lib/landing/dictationCheck';
import { track } from '@/lib/analytics';
import StartLink from './StartLink';

interface DemoSentence {
  text: string;
  /** Question type, shown to the learner. */
  kind: string;
  /** Part 1 style items come with a picture. */
  scene?: 'desk';
}

// Original practice sentences, none taken from a TOEIC test. No digits or symbols, so words compare one-to-one.
const SENTENCES: DemoSentence[] = [
  { text: 'Where can I find the quarterly report?', kind: 'Part 2 · hỏi đáp' },
  { text: 'A woman is typing on a laptop.', kind: 'Part 1 · mô tả ảnh', scene: 'desk' },
  { text: 'Could you send me the invoice before Friday?', kind: 'Part 2 · hỏi đáp' },
  { text: 'Who is in charge of the new marketing campaign?', kind: 'Part 2 · hỏi đáp' },
  { text: 'The meeting has been moved to the main conference room.', kind: 'Hội thoại công sở' },
  { text: 'Would you like to reschedule the appointment?', kind: 'Part 2 · hỏi đáp' },
  { text: 'We need to renew the contract at the end of the month.', kind: 'Hội thoại công sở' },
  { text: 'How long does the shipment usually take?', kind: 'Part 2 · hỏi đáp' },
];

/** Flat illustration for the Part 1 style item: a woman typing on a laptop at her desk. Decorative, so hidden from screen readers. */
function DeskScene() {
  return (
    <svg viewBox="0 0 320 180" aria-hidden className="h-auto w-full max-w-[360px] rounded-xl border border-[var(--lp-line)] bg-[var(--lp-soft)]">
      {/* window */}
      <rect x="214" y="18" width="86" height="62" rx="6" fill="var(--lp-card)" opacity=".85" />
      <path d="M257 18v62M214 49h86" stroke="var(--lp-line)" strokeWidth="3" />
      <circle cx="236" cy="34" r="7" fill="#ffd84d" />
      {/* plant */}
      <path d="M30 112c-8-12-6-26 2-34 4 12 4 22-2 34zM36 112c2-16 12-26 24-28-2 14-10 24-24 28z" fill="#3f9a6e" />
      <path d="M24 110h24l-3 18H27z" fill="#c9784f" />
      {/* chair back */}
      <rect x="58" y="72" width="20" height="66" rx="9" fill="var(--lp-ink2)" opacity=".5" />
      {/* torso */}
      <path d="M78 134c-4-26 2-48 22-52 18-2 28 10 28 30v22z" fill="var(--lp-brand)" />
      {/* head, hair */}
      <circle cx="108" cy="62" r="16" fill="#f1c4a0" />
      <path d="M91 64c-3-17 8-28 21-26 9 1 14 8 13 15-7-1-12-5-15-10-3 7-9 12-19 21z" fill="#2f211d" />
      <circle cx="90" cy="72" r="8" fill="#2f211d" />
      {/* arm to keyboard */}
      <path d="M118 90l18 20 12 6" stroke="var(--lp-brand)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M136 110l14 7" stroke="#f1c4a0" strokeWidth="9" strokeLinecap="round" fill="none" />
      {/* laptop */}
      <path d="M150 118l10-44h54l-8 44z" fill="var(--lp-card)" stroke="var(--lp-ink2)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M170 88h30M168 98h22M166 108h26" stroke="var(--lp-brand)" strokeWidth="4" strokeLinecap="round" opacity=".75" />
      <rect x="140" y="118" width="84" height="7" rx="3" fill="var(--lp-ink2)" />
      {/* desk */}
      <rect x="14" y="124" width="292" height="11" rx="4" fill="#b98a5e" />
      <rect x="26" y="135" width="268" height="40" fill="#9c7249" />
      {/* mug */}
      <rect x="256" y="104" width="20" height="20" rx="4" fill="var(--lp-red)" />
      <path d="M276 109h5a5 5 0 010 10h-5" stroke="var(--lp-red)" strokeWidth="3" fill="none" />
    </svg>
  );
}

type SpeechState = 'ok' | 'loading' | 'no-english-voice' | 'unsupported';

function readSpeechState(): SpeechState {
  if (!('speechSynthesis' in window)) return 'unsupported';
  const voices = window.speechSynthesis.getVoices();
  if (voices.some((v) => /^en/i.test(v.lang))) return 'ok';
  // Chrome fills the voice list asynchronously, so an empty list means "not loaded yet", not "no voices".
  return voices.length > 0 ? 'no-english-voice' : 'loading';
}

function subscribeToVoices(onChange: () => void) {
  if (!('speechSynthesis' in window)) return () => {};
  window.speechSynthesis.addEventListener('voiceschanged', onChange);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', onChange);
}

export default function DictationDemo() {
  const [index, setIndex] = useState(0);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const fieldId = useId();

  const speech = useSyncExternalStore<SpeechState>(subscribeToVoices, readSpeechState, () => 'ok');
  const canSpeak = speech === 'ok' || speech === 'loading';
  const item = SENTENCES[index];

  const speak = () => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(item.text);
    u.lang = 'en-US';
    const voices = synth.getVoices();
    const voice = voices.find((v) => /^en[-_]US/i.test(v.lang)) ?? voices.find((v) => /^en/i.test(v.lang));
    if (voice) u.voice = voice;
    u.rate = slow ? 0.7 : 0.95;
    u.onstart = () => setPlaying(true);
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    setHasPlayed(true);
    track('demo_play', { slow });
    synth.speak(u);
  };

  const next = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setPlaying(false);
    setHasPlayed(false);
    setIndex((index + 1) % SENTENCES.length);
    setText('');
    setResult(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const checked = checkDictation(item.text, text);
    setResult(checked);
    track('demo_check', { correct: checked.correct, total: checked.cells.length });
  };

  const perfect = result && result.correct === result.cells.length && result.extra.length === 0;

  return (
    <div className="rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--lp-ink2)]">
          Câu {index + 1} / {SENTENCES.length} · {item.kind} · <span className="font-medium">câu luyện mẫu, không phải đề TOEIC</span>
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSlow(!slow)}
            aria-pressed={slow}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition-colors ${
              slow ? 'border-[var(--lp-brand)] bg-[var(--lp-soft)] text-[var(--lp-ink)]' : 'border-[var(--lp-line)] text-[var(--lp-ink2)] hover:text-[var(--lp-ink)]'
            }`}
          >
            <Snail className="h-4 w-4" aria-hidden /> Đọc chậm
          </button>
          <button
            type="button"
            onClick={next}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lp-line)] px-3.5 py-2 text-sm font-bold text-[var(--lp-ink2)] transition-colors hover:text-[var(--lp-ink)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> Câu khác
          </button>
        </div>
      </div>

      {item.scene === 'desk' && (
        <div className="mt-5">
          <DeskScene />
          <p className="mt-2 text-xs text-[var(--lp-ink2)]">Câu dạng Part 1: bạn nghe câu mô tả bức ảnh này.</p>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        {canSpeak ? (
          <button
            type="button"
            onClick={speak}
            className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-full bg-[var(--lp-brand)] px-6 py-3.5 text-base font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)]"
          >
            <Volume2 className={`h-5 w-5 ${playing ? 'animate-pulse' : ''}`} aria-hidden />
            {playing ? 'Đang đọc…' : 'Nghe câu này'}
          </button>
        ) : (
          <p className="rounded-xl bg-[var(--lp-soft)] px-4 py-3 text-sm font-medium text-[var(--lp-ink)]">
            {speech === 'unsupported' ? 'Trình duyệt này chưa hỗ trợ giọng đọc.' : 'Máy của bạn chưa cài giọng tiếng Anh.'} Hãy gõ lại câu sau để thử cách chấm:{' '}
            <strong>{item.text}</strong>
          </p>
        )}
        <p className="text-sm text-[var(--lp-ink2)]">Bấm nghe, rồi gõ lại đúng những gì bạn nghe được. Nghe lại bao nhiêu lần tùy ý.</p>
      </div>

      <form onSubmit={submit} className="mt-5">
        <label htmlFor={fieldId} className="sr-only">Gõ lại câu bạn vừa nghe</label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(e) => { setText(e.target.value); if (result) setResult(null); }}
          rows={2}
          placeholder="Gõ câu bạn nghe được ở đây…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="w-full resize-none rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] px-4 py-3 text-lg text-[var(--lp-ink)] placeholder:text-[var(--lp-ink2)]/70 focus-visible:border-[var(--lp-brand)]"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-ink)] px-6 py-3 text-base font-bold text-[var(--lp-paper)] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          >
            Kiểm tra <Check className="h-4 w-4" aria-hidden />
          </button>
          {!hasPlayed && canSpeak && <span className="text-sm text-[var(--lp-ink2)]">Bạn cần nghe câu trước đã.</span>}
        </div>
      </form>

      <div aria-live="polite" className="mt-6">
        {result && (
          <div className="rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="lp-display text-2xl font-bold">
                {perfect ? 'Chính xác, tuyệt vời!' : `${result.correct}/${result.cells.length} từ đúng`}
              </p>
              <p className="text-sm text-[var(--lp-ink2)]">Đáp án đối chiếu từng từ</p>
            </div>
            <p className="mt-4 flex flex-wrap gap-2 text-lg font-semibold leading-none">
              {result.cells.map((c, i) => (
                <span
                  key={i}
                  className={`inline-flex flex-col rounded-lg px-2.5 py-1.5 ${
                    c.status === 'ok'
                      ? 'bg-[var(--lp-ok)]/15 text-[var(--lp-ok)]'
                      : 'bg-[var(--lp-red)]/12 text-[var(--lp-red)] ring-1 ring-[var(--lp-red)]/40'
                  }`}
                >
                  <span>{c.word}</span>
                  {c.status === 'wrong' && (
                    <span className="mt-1 flex items-center gap-1 text-xs font-bold line-through opacity-80">
                      <X className="h-3 w-3" aria-hidden /> {c.typed}
                    </span>
                  )}
                  {c.status === 'missing' && <span className="mt-1 text-xs font-bold opacity-80">bạn chưa gõ</span>}
                </span>
              ))}
            </p>
            {result.extra.length > 0 && <p className="mt-3 text-sm text-[var(--lp-ink2)]">Từ thừa: {result.extra.join(', ')}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-[var(--lp-line)] pt-5">
              <StartLink source="demo_result" className="group inline-flex items-center gap-2 rounded-full bg-[var(--lp-brand)] px-6 py-3 text-base font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)]">
                Làm tiếp với 30 đề TOEIC <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </StartLink>
              <button type="button" onClick={next} className="text-sm font-bold text-[var(--lp-ink)] underline decoration-[var(--lp-brand)] decoration-2 underline-offset-4">
                Thử câu khác
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
