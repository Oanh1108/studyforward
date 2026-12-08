"use client";

import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Loader2, RefreshCw, Volume2 } from 'lucide-react';
import { TET_WORDS } from '@/lib/tet';
import { myVocabApi } from '@/lib/myVocabApi';
import { folderNamed } from '@/lib/vocabulary/namedFolder';

/**
 * The Tet colours and movements. The colours replace the site's own variables only while this is on screen, so the
 * rest of the site keeps its usual look.
 */
const STYLES = `
:root:not(.dark){--bg-base:#fff6ef;--bg-subtle:#fff0e7;--bg-muted:#ffe5d8;--border:#f3dbcd;--border-subtle:#fbe9df;--brand:#c81e2c;--brand-hover:#a8141f;--brand-text:#b0121f;--brand-light:rgba(200,30,44,.1)}
.dark{--bg-base:#160a0e;--brand-text:#fca5a5}
@keyframes tet-petal{0%{transform:translate3d(0,-8vh,0) rotate(0) rotateY(0);opacity:0}8%{opacity:.72}35%{transform:translate3d(48px,32vh,0) rotate(130deg) rotateY(160deg)}65%{transform:translate3d(-22px,66vh,0) rotate(250deg) rotateY(300deg)}92%{opacity:.62}100%{transform:translate3d(30px,108vh,0) rotate(400deg) rotateY(430deg);opacity:0}}
@keyframes tet-pop{0%{transform:translateY(10px) scale(.92);opacity:0}100%{transform:none;opacity:1}}
@keyframes tet-wiggle{0%,72%,100%{transform:rotate(0)}76%{transform:rotate(-9deg) scale(1.04)}82%{transform:rotate(8deg) scale(1.04)}88%{transform:rotate(-5deg)}94%{transform:rotate(3deg)}}
@keyframes tet-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes tet-shine{to{background-position:-200% center}}
@keyframes tet-spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--x),var(--y)) scale(.2);opacity:0}}
.tet-shine{background:linear-gradient(110deg,#fcd34d 35%,#fffbe6 50%,#fcd34d 65%);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:tet-shine 3.2s linear infinite}
@media (prefers-reduced-motion:reduce){.tet-shine{animation:none}}
`;

// left edge (%), size, seconds to fall, head start, colour; a blossom when the last is true
const PETALS: [number, number, number, number, string, boolean?][] = [
  [3, 22, 15, 0, '#f783ac'], [11, 16, 21, 8, '#fbbf24'], [21, 26, 19, 3, '#f9a8c0', true], [30, 17, 24, 12, '#f783ac'],
  [41, 20, 17, 6, '#fbbf24', true], [50, 15, 22, 15, '#f783ac'], [59, 23, 18, 1, '#f9a8c0'], [67, 18, 25, 10, '#fbbf24'],
  [74, 24, 16, 5, '#f783ac', true], [82, 16, 20, 13, '#f9a8c0'], [90, 21, 23, 2, '#fbbf24', true], [96, 19, 18, 9, '#f783ac'],
];
const PETAL = 'M12 2c5 2 9 7 8 12.5-.8 4.6-4.6 6.8-8 4.8-3.4 2-7.2-.2-8-4.8C3 9 7 4 12 2z';

/** The Tet look of the page: warm colours, and peach and apricot blossom drifting down. */
export function TetAtmosphere() {
  return (
    <>
      <style>{STYLES}</style>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden motion-reduce:hidden">
        {PETALS.map(([left, size, seconds, delay, color, blossom]) => (
          <svg key={left} width={size} height={size} viewBox="0 0 24 24" className="absolute top-0 drop-shadow-sm" style={{ left: `${left}%`, opacity: 0, animation: `tet-petal ${seconds}s linear ${delay}s infinite` }}>
            {blossom ? (
              <>
                {[0, 72, 144, 216, 288].map((turn) => (
                  <ellipse key={turn} cx="12" cy="6.5" rx="4.2" ry="5.5" fill={color} transform={`rotate(${turn} 12 12)`} />
                ))}
                <circle cx="12" cy="12" r="2.6" fill="#fff3b0" />
              </>
            ) : (
              <path d={PETAL} fill={color} />
            )}
          </svg>
        ))}
      </div>
    </>
  );
}

const SPARK_COLOURS = ['#fbbf24', '#ef4444', '#f9a8c0', '#fde68a'];

/** A little firework wherever it is clicked. */
export function Sparks({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const next = useRef(0);
  return (
    <span
      className={`relative inline-flex ${className}`}
      onClickCapture={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        // pressed with the keyboard: there is no pointer, so burst from the middle
        const x = e.clientX ? e.clientX - box.left : box.width / 2;
        const y = e.clientY ? e.clientY - box.top : box.height / 2;
        const id = next.current++;
        setBursts((all) => [...all, { id, x, y }]);
        setTimeout(() => setBursts((all) => all.filter((b) => b.id !== id)), 700);
      }}
    >
      {children}
      {bursts.map((burst) => (
        <span key={burst.id} aria-hidden="true" className="pointer-events-none absolute z-20 motion-reduce:hidden" style={{ left: burst.x, top: burst.y }}>
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className="absolute -ml-1 -mt-1 h-2 w-2 rounded-full"
              style={{ background: SPARK_COLOURS[i % SPARK_COLOURS.length], '--x': `${Math.cos((i * Math.PI) / 6) * 46}px`, '--y': `${Math.sin((i * Math.PI) / 6) * 46}px`, animation: 'tet-spark .65s ease-out forwards' } as React.CSSProperties}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

const speak = (text: string) => {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const voice = new SpeechSynthesisUtterance(text);
  voice.lang = 'en-US';
  voice.rate = 0.9;
  window.speechSynthesis.speak(voice);
};

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600';
const chip = `inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-red-500/25 bg-[var(--bg-card)] px-3 text-xs font-bold text-red-700 hover:bg-red-500/10 disabled:cursor-default dark:text-red-300 ${focus}`;

/** "Hái lộc": open a lucky envelope for a Tet word, hear it, keep it in the notebook. */
export function TetLuck() {
  // a different one each day, then in turn
  const [index, setIndex] = useState(() => new Date().getDate() % TET_WORDS.length);
  const [opened, setOpened] = useState(false);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const { word, ipa, meaning } = TET_WORDS[index];
  const shown = useRef(word);
  useEffect(() => {
    shown.current = word;
  }, [word]);

  const open = (next: number) => {
    setIndex(next);
    setOpened(true);
    setSaving('idle');
    speak(TET_WORDS[next].word);
  };

  const save = async () => {
    setSaving('saving');
    try {
      const folderId = await folderNamed('Tết');
      await myVocabApi.addMyWord({ folderId, language: 'en', word, meaning, ipa });
      if (shown.current === word) setSaving('saved'); // not for a word opened meanwhile
    } catch {
      if (shown.current === word) setSaving('failed');
    }
  };

  return (
    <section aria-label="Hái lộc đầu xuân" className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-400/20 via-[var(--bg-card)] to-red-500/10 px-4 py-2.5">
      <Sparks className="shrink-0">
        <button type="button" onClick={() => open(opened ? (index + 1) % TET_WORDS.length : index)} aria-label={opened ? 'Mở bao lì xì khác' : 'Mở bao lì xì'} className={`cursor-pointer rounded-2xl ${focus}`}>
          <img src={opened ? '/tet/envelope-open.svg' : '/tet/envelope.svg'} alt="" width={96} height={96} className={`h-20 w-20 sm:h-24 sm:w-24 ${opened ? '' : 'motion-safe:animate-[tet-wiggle_2.6s_ease-in-out_infinite]'}`} />
        </button>
      </Sparks>

      <div className="min-w-0 flex-1">
        <div aria-live="polite">
          {opened ? (
            <p key={word} className="flex flex-wrap items-baseline gap-x-3 motion-safe:animate-[tet-pop_.4s_ease-out]">
              <span lang="en" className="text-xl font-extrabold text-red-700 dark:text-red-300">{word}</span>
              <span lang="en" className="text-xs text-[var(--text-muted)]">{ipa}</span>
              <span className="text-sm font-bold text-[var(--text-primary)]">{meaning}</span>
            </p>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--text-primary)]">Hái lộc đầu xuân · Nhận một từ may mắn</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">Mở lì xì để học từ Tết, nghe phát âm và lưu vào sổ từ.</p>
              </div>
              <button
                type="button"
                onClick={() => open(index)}
                className={`inline-flex shrink-0 self-start sm:self-center items-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-transform hover:scale-[1.02] cursor-pointer ${focus}`}
              >
                Mở lì xì →
              </button>
            </div>
          )}
        </div>
        {opened && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            <button type="button" onClick={() => speak(word)} aria-label={`Nghe phát âm ${word}`} className={chip}>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Nghe
            </button>
            <button type="button" onClick={save} disabled={saving === 'saving' || saving === 'saved'} className={chip}>
              {saving === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : saving === 'saved' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />}
              {saving === 'saved' ? 'Đã lưu vào thư mục Tết' : saving === 'failed' ? 'Chưa lưu được, thử lại' : 'Lưu vào sổ từ'}
            </button>
            <button type="button" onClick={() => open((index + 1) % TET_WORDS.length)} className={chip}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Hái lộc khác
            </button>
          </div>
        )}
      </div>

      <div aria-hidden="true" className="pointer-events-none hidden shrink-0 items-end xl:flex">
        <img src="/tet/banh-chung.svg" alt="" width={76} height={76} className="-mr-3" />
        <img src="/tet/kumquat.svg" alt="" width={104} height={104} />
      </div>
    </section>
  );
}
