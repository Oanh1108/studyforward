import { Bookmark } from 'lucide-react';

// One real-looking TOEIC Part 2 sentence, typed with one mistake.
const TYPED: { word: string; fix?: string }[] = [
  { word: 'Where' }, { word: 'can' }, { word: 'I' }, { word: 'find' }, { word: 'the' },
  { word: 'quater', fix: 'quarterly' }, { word: 'report?' },
];

const BARS = [18, 34, 26, 48, 62, 40, 70, 54, 38, 66, 80, 58, 44, 72, 52, 36, 60, 46, 30, 56, 42, 28, 50, 34, 22, 38, 26, 18];
const PLAYED = 17;

/** A dictation worksheet rendered as paper: ruled lines, red-pen correction, score stamp. Purely presentational. */
export default function HeroSheet() {
  return (
    <figure
      className="lp-sheet relative mx-auto w-full max-w-[540px] xl:max-w-[640px] rounded-[10px] border border-[var(--lp-line)] bg-[var(--lp-card)]"
      aria-label="Ví dụ một lượt nghe chép: người học gõ sai từ quarterly và được sửa bằng bút đỏ"
    >
      {/* header */}
      <div className="flex items-center justify-between gap-4 border-b border-[var(--lp-line)] px-5 py-3 text-[12px] font-semibold text-[var(--lp-ink2)]">
        <span className="min-w-0">TOEIC 2024 · Test 04 · Part 2 · Câu 11</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">00:04 / 00:09</span>
      </div>

      {/* audio line */}
      <div className="flex h-14 items-center gap-[3px] px-5" aria-hidden>
        {BARS.map((h, i) => (
          <span
            key={i}
            className={`lp-eq-bar block w-[5px] rounded-full ${i < PLAYED ? 'bg-[var(--lp-ink)]' : 'bg-[var(--lp-line)]'}`}
            style={{ height: `${h}%`, animationDelay: i < PLAYED ? `${(i * 70) % 700}ms` : undefined, animationPlayState: i < PLAYED ? 'running' : 'paused', animation: i < PLAYED ? undefined : 'none' }}
          />
        ))}
      </div>

      {/* notebook area */}
      <div className="relative border-t border-[var(--lp-line)]">
        <span aria-hidden className="absolute bottom-0 left-12 top-0 w-px bg-[var(--lp-red)] opacity-30" />
        <div className="lp-ruled pb-3 pl-16 pr-5 pt-3">
          <p className="h-[40px] text-[11px] font-bold uppercase leading-[40px] tracking-[0.14em] text-[var(--lp-ink2)]">Bạn chép</p>
          <p className="min-h-[40px] text-[19px] font-semibold leading-[40px] text-[var(--lp-ink)]">
            {TYPED.map((t, i) => (
              <span key={i} className="lp-sheet-word relative mr-[0.4em] inline-block" style={{ animationDelay: `${300 + i * 170}ms` }}>
                {t.fix ? (
                  <>
                    <span className="text-[var(--lp-red)] line-through decoration-2">{t.word}</span>
                    <span aria-hidden className="lp-pen absolute -top-[15px] left-1/2 -translate-x-1/2 -rotate-3 whitespace-nowrap text-[26px] font-bold leading-none text-[var(--lp-red)]">
                      {t.fix}
                    </span>
                  </>
                ) : (
                  t.word
                )}
              </span>
            ))}
          </p>
          <p className="h-[40px] text-[11px] font-bold uppercase leading-[40px] tracking-[0.14em] text-[var(--lp-ink2)]">Đáp án</p>
          <p className="min-h-[40px] text-[19px] sm:pr-20 font-semibold leading-[40px] text-[var(--lp-ink2)]">
            Where can I find the <span className="lp-mark text-[var(--lp-ink)]">quarterly</span> report?
          </p>
          <div className="h-[40px]" />
        </div>

        <div className="lp-stamp absolute bottom-3 right-5 flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-[3px] border-[var(--lp-ok)] text-[var(--lp-ok)]" aria-hidden>
          <span className="lp-display text-[26px] font-extrabold leading-none tabular-nums">6/7</span>
          <span className="text-[10px] font-bold uppercase tracking-wider">từ đúng</span>
        </div>
      </div>

      {/* vocabulary capture */}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--lp-line)] px-5 py-3.5">
        <div className="min-w-0">
          <span className="text-[15px] font-bold text-[var(--lp-ink)]">quarterly</span>
          <span className="ml-2 text-[13px] text-[var(--lp-ink2)]">/ˈkwɔːrtərli/ · hàng quý</span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--lp-line)] px-3 py-1.5 text-[12px] font-bold text-[var(--lp-ink)]">
          <Bookmark className="h-3.5 w-3.5" aria-hidden /> Lưu vào sổ
        </span>
      </div>
    </figure>
  );
}
