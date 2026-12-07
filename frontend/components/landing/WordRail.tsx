'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { RefreshCw } from 'lucide-react';

interface Word {
  word: string;
  ipa: string;
  pos: string;
  vi: string;
  example: string;
}

// Common TOEIC words. These are examples, not live data.
const WORDS: Word[] = [
  { word: 'negotiate', ipa: '/nɪˈɡoʊʃieɪt/', pos: 'động từ', vi: 'đàm phán, thương lượng', example: 'We need to negotiate the price.' },
  { word: 'invoice', ipa: '/ˈɪnvɔɪs/', pos: 'danh từ', vi: 'hóa đơn', example: 'Please send the invoice by Friday.' },
  { word: 'deadline', ipa: '/ˈdedlaɪn/', pos: 'danh từ', vi: 'hạn chót', example: 'The deadline is next Monday.' },
  { word: 'reservation', ipa: '/ˌrezərˈveɪʃn/', pos: 'danh từ', vi: 'việc đặt chỗ', example: 'I have a reservation for two.' },
  { word: 'itinerary', ipa: '/aɪˈtɪnəreri/', pos: 'danh từ', vi: 'lịch trình', example: 'Please check the itinerary before you book.' },
  { word: 'quarterly', ipa: '/ˈkwɔːrtərli/', pos: 'tính từ', vi: 'hằng quý', example: 'Where can I find the quarterly report?' },
  { word: 'colleague', ipa: '/ˈkɑːliːɡ/', pos: 'danh từ', vi: 'đồng nghiệp', example: 'My colleague will join the meeting.' },
  { word: 'renovation', ipa: '/ˌrenəˈveɪʃn/', pos: 'danh từ', vi: 'việc cải tạo, sửa chữa', example: 'The renovation will take two weeks.' },
  { word: 'subsidiary', ipa: '/səbˈsɪdieri/', pos: 'danh từ', vi: 'công ty con', example: 'The subsidiary reported higher profits.' },
  { word: 'registration', ipa: '/ˌredʒɪˈstreɪʃn/', pos: 'danh từ', vi: 'việc đăng ký', example: 'Online registration closes on Friday.' },
  { word: 'agenda', ipa: '/əˈdʒendə/', pos: 'danh từ', vi: 'chương trình nghị sự', example: 'Please review the agenda before the meeting.' },
  { word: 'budget', ipa: '/ˈbʌdʒɪt/', pos: 'danh từ', vi: 'ngân sách', example: 'We must stay within the budget.' },
  { word: 'candidate', ipa: '/ˈkændɪdeɪt/', pos: 'danh từ', vi: 'ứng viên', example: 'The candidate has five years of experience.' },
  { word: 'contract', ipa: '/ˈkɑːntrækt/', pos: 'danh từ', vi: 'hợp đồng', example: 'Both parties signed the contract.' },
  { word: 'customer', ipa: '/ˈkʌstəmər/', pos: 'danh từ', vi: 'khách hàng', example: 'Every customer receives a free gift.' },
  { word: 'delivery', ipa: '/dɪˈlɪvəri/', pos: 'danh từ', vi: 'việc giao hàng', example: 'The delivery will arrive on Tuesday.' },
  { word: 'employee', ipa: '/ɪmˈplɔɪiː/', pos: 'danh từ', vi: 'nhân viên', example: 'Each employee must wear a badge.' },
  { word: 'expense', ipa: '/ɪkˈspens/', pos: 'danh từ', vi: 'chi phí', example: 'Travel expenses will be reimbursed.' },
  { word: 'inventory', ipa: '/ˈɪnvəntɔːri/', pos: 'danh từ', vi: 'hàng tồn kho', example: 'We check the inventory every month.' },
  { word: 'manufacturer', ipa: '/ˌmænjuˈfæktʃərər/', pos: 'danh từ', vi: 'nhà sản xuất', example: 'The manufacturer offers a two-year warranty.' },
  { word: 'promotion', ipa: '/prəˈmoʊʃn/', pos: 'danh từ', vi: 'sự thăng chức, khuyến mãi', example: 'She received a promotion last month.' },
  { word: 'refund', ipa: '/ˈriːfʌnd/', pos: 'danh từ', vi: 'tiền hoàn lại', example: 'You can request a full refund.' },
  { word: 'shipment', ipa: '/ˈʃɪpmənt/', pos: 'danh từ', vi: 'lô hàng', example: 'The shipment was delayed by the storm.' },
  { word: 'warranty', ipa: '/ˈwɔːrənti/', pos: 'danh từ', vi: 'bảo hành', example: 'The warranty covers repairs for one year.' },
];

// Header-band and body tints, one per card (palette proposed by Antigravity, contrast re-checked with a script).
const SWATCHES = [
  { band: ['#b9e0fa', '#1e3c5f'], body: ['#f0f7ff', '#121c2c'] }, // Sky Blue
  { band: ['#c8d2ff', '#283264'], body: ['#f2f4ff', '#141830'] }, // Periwinkle Indigo
  { band: ['#b4ebf2', '#18414b'], body: ['#eefcfe', '#101e22'] }, // Glacier Aqua
  { band: ['#b4e4d7', '#184137'], body: ['#eefaf6', '#101e1a'] }, // Seafoam Teal
  { band: ['#c3d2e1', '#28374b'], body: ['#f2f5fa', '#141a22'] }, // Slate Steel
  { band: ['#c8e1c8', '#223728'], body: ['#f2f8f2', '#121c16'] }, // Eucalyptus Sage
  { band: ['#f0e1c3', '#463722'], body: ['#fcf8f0', '#1e1a14'] }, // Vintage Cream
  { band: ['#f8cdb9', '#502e2a'], body: ['#fef6f2', '#201616'] }, // Muted Peach
] as const;

const SLOT = 62; // width a resting (edge-on) card takes on the rail
const OPEN = 330; // width the facing card takes, which pushes its neighbours apart

function Highlighted({ text, word }: { text: string; word: string }) {
  const i = text.toLowerCase().indexOf(word.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[4px] bg-[var(--lp-brand)] px-[5px] py-px font-bold text-[var(--lp-on-brand)]">{text.slice(i, i + word.length)}</mark>
      {text.slice(i + word.length)}
    </>
  );
}

/** The punched hole the hook goes through. */
function Hole() {
  return (
    <span
      aria-hidden
      className="absolute left-1/2 top-[4cqw] z-[4] h-[8cqw] w-[8cqw] -translate-x-1/2 rounded-full border-[1.5px] border-[var(--lp-ink2)]/50 bg-[var(--lp-paper)] shadow-[inset_0_2px_3px_rgba(14,26,69,0.35)]"
    />
  );
}

interface DragApi {
  start: (i: number) => void;
  move: (dx: number) => void;
  end: () => void;
}

function HangingCard({
  w,
  index,
  active,
  flipped,
  tabbable,
  slotW,
  onPointerEnterMouse,
  onClickCard,
  onFocusCard,
  onKey,
  register,
  setSlide,
  setTilt,
  drag,
}: {
  w: Word;
  index: number;
  active: boolean;
  flipped: boolean;
  tabbable: boolean;
  slotW: number;
  onPointerEnterMouse: () => void;
  onClickCard: () => void;
  onFocusCard: () => void;
  onKey: (e: KeyboardEvent<HTMLButtonElement>) => void;
  register: (el: HTMLButtonElement | null) => void;
  setSlide: (el: HTMLDivElement | null) => void;
  setTilt: (el: HTMLDivElement | null) => void;
  drag: DragApi;
}) {
  const startX = useRef<number | null>(null);
  const moved = useRef(false);

  // Dragging is for mouse and pen only. A finger swipe scrolls the rail, and a tap turns or flips the card.
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    startX.current = e.clientX;
    moved.current = false;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    if (!moved.current && Math.abs(dx) > 5) {
      // only now is it a drag; capturing earlier would redirect the click away from the button
      moved.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.start(index);
    }
    if (moved.current) drag.move(dx);
  };
  const up = () => {
    if (startX.current === null) return;
    startX.current = null;
    if (moved.current) drag.end();
    // let the click that follows a drag be ignored, then forget the drag
    setTimeout(() => {
      moved.current = false;
    }, 0);
  };

  const len = w.word.length;
  const num = String(index + 1).padStart(2, '0');
  const face =
    'lp-face absolute inset-0 flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-[var(--lp-line)] bg-[var(--lp-card)] shadow-[0_12px_26px_-12px_rgba(14,26,69,0.3),0_2px_6px_-1px_rgba(14,26,69,0.1)] [container-type:inline-size]';
  const top = 'flex h-[19cqw] shrink-0 items-center justify-between border-b border-[var(--lp-line)] [background-color:var(--bl)] dark:[background-color:var(--bd)] px-[7.5cqw] pt-[5cqw]';
  const small = 'text-[clamp(9px,4.6cqw,12px)] font-bold tracking-[0.08em]';

  return (
    <div
      className="lp-slot relative h-[336px] shrink-0"
      style={{
        width: active ? OPEN : slotW,
        zIndex: active ? 10 : undefined,
        ['--bl' as string]: SWATCHES[index % SWATCHES.length].band[0],
        ['--bd' as string]: SWATCHES[index % SWATCHES.length].band[1],
        ['--yl' as string]: SWATCHES[index % SWATCHES.length].body[0],
        ['--yd' as string]: SWATCHES[index % SWATCHES.length].body[1],
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') onPointerEnterMouse();
      }}
    >
      {/* slides sideways when dragged; the hooks live here so they stay on the rail while the card swings */}
      <div
        ref={setSlide}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="absolute left-1/2 top-0 -ml-[120px] w-[240px] cursor-grab select-none pt-6 active:cursor-grabbing"
      >
        {/* back strand of the hook: down from the rail behind the card (the rail hides its top, the card hides its bottom) */}
        <svg aria-hidden viewBox="0 0 36 68" fill="none" className="absolute left-1/2 top-[-10px] z-[1] h-[68px] w-9 -translate-x-1/2 overflow-visible text-[#3a4260] dark:text-[#7d89ad]">
          <path d="M22 2 L22 38" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>

        {/* the card swings around its hole */}
        <div ref={setTilt} className="relative z-[3]" style={{ transformOrigin: '50% 19px' }}>
          <div className="lp-sway" style={{ animationDelay: `${-index * 1.1}s`, transformOrigin: '50% 19px', ['--rest' as string]: `${[-1.6, 1.3, -1.1, 1.5, -1.3, 1][index % 6]}deg` }}>
            <button
              ref={register}
              type="button"
              tabIndex={tabbable ? 0 : -1}
              aria-pressed={flipped}
              aria-label={`${w.word}, ${w.vi}. Bấm để lật thẻ.`}
              onFocus={onFocusCard}
              onClick={() => {
                // a click ends a mouse drag without doing anything else
                if (moved.current) {
                  moved.current = false;
                  return;
                }
                onClickCard();
              }}
              onKeyDown={onKey}
              className="lp-hangbtn group block aspect-[4/5] w-full rounded-2xl text-left [perspective:2000px]"
            >
              <span
                className={`lp-turn relative block h-full w-full ${active ? "" : "lp-rest"}`}
                style={{ ['--flip' as string]: flipped ? '180deg' : '0deg', ['--idle' as string]: active ? '0deg' : '-74deg' }}
              >
                {/* front */}
                <span aria-hidden={flipped} className={face}>
                  <Hole />
                  <span className={top}>
                    <span className={`${small} text-[var(--lp-ink2)]`}>{num}</span>
                    <span className={`${small} inline-flex items-center gap-[1.5cqw] text-[var(--lp-ink2)]`}>
                      <span aria-hidden className="lp-fade h-[1.6cqw] w-[1.6cqw] rounded-[0.6cqw] bg-[var(--lp-mark)]" />
                      TOEIC
                    </span>
                  </span>
                  <span className="flex flex-1 flex-col items-start justify-center [background-color:var(--yl)] dark:[background-color:var(--yd)] bg-[radial-gradient(var(--lp-line)_1px,transparent_1px)] [background-position:8px_8px] [background-size:16px_16px] px-[8.3cqw] py-[6cqw]">
                    <span aria-hidden className="lp-fade mb-[4.5cqw] h-[1.5cqw] w-[11.7cqw] rounded-full bg-[var(--lp-brand)]" />
                    <span className="lp-fade lp-display font-extrabold leading-[1.05] text-[var(--lp-ink)]" style={{ fontSize: `clamp(16px, calc(100cqw * 1.45 / ${len}), 40px)`, letterSpacing: '-0.025em' }}>
                      {w.word}
                    </span>
                    <span className="lp-fade mt-[3cqw] font-medium text-[var(--lp-ink2)]" style={{ fontSize: 'clamp(11px, 5.8cqw, 15px)' }}>{w.ipa}</span>
                    <span className="lp-fade mt-[5cqw] rounded-full border border-[var(--lp-line)] bg-[var(--lp-soft)] px-[4.2cqw] py-[1.5cqw] font-bold text-[var(--lp-brand)]" style={{ fontSize: 'clamp(10px, 5cqw, 13px)' }}>
                      {w.pos}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center justify-between border-t border-dashed border-[var(--lp-line)] [background-color:var(--yl)] dark:[background-color:var(--yd)] px-[7.5cqw] py-[4.4cqw]">
                    <span className="lp-fade font-medium text-[var(--lp-ink2)]" style={{ fontSize: 'clamp(10px, 5cqw, 13px)' }}>Bấm để lật</span>
                    <RefreshCw className="lp-fade h-[6.2cqw] w-[6.2cqw] text-[var(--lp-brand)]" aria-hidden />
                  </span>
                </span>

                {/* back */}
                <span aria-hidden={!flipped} className={`${face} lp-back`}>
                  <Hole />
                  <span className={top}>
                    <span className={`${small} truncate text-[var(--lp-ink2)]`}>{w.word}</span>
                    <span className={`${small} text-[var(--lp-ink2)]`}>{num}</span>
                  </span>
                  <span className="flex flex-1 flex-col justify-between gap-[5cqw] [background-color:var(--yl)] dark:[background-color:var(--yd)] px-[7.5cqw] pb-[7.5cqw] pt-[6.7cqw]">
                    <span>
                      <span className="mb-[2cqw] block font-bold uppercase tracking-[0.09em] text-[var(--lp-brand)]" style={{ fontSize: 'clamp(9px, 4.2cqw, 11px)' }}>Nghĩa tiếng Việt</span>
                      <span className="lp-display block font-bold leading-[1.25] text-[var(--lp-ink)]" style={{ fontSize: 'clamp(15px, 8.75cqw, 26px)' }}>{w.vi}</span>
                    </span>
                    <span className="block rounded-[4.2cqw] border border-l-[3px] border-[var(--lp-line)] border-l-[var(--lp-brand)] bg-[var(--lp-soft)] px-[5cqw] py-[4.6cqw]">
                      <span className="mb-[1.6cqw] block font-bold uppercase tracking-[0.08em] text-[var(--lp-ink2)]" style={{ fontSize: 'clamp(9px, 4.2cqw, 11px)' }}>Ví dụ</span>
                      <span className="block leading-[1.5] text-[var(--lp-ink)]" style={{ fontSize: 'clamp(11px, 5.6cqw, 15px)' }}>
                        “<Highlighted text={w.example} word={w.word} />”
                      </span>
                    </span>
                  </span>
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* front strand: over the rail, down in front of the card and into the hole, where it turns and comes back up behind */}
        <svg aria-hidden viewBox="0 0 36 68" fill="none" className="pointer-events-none absolute left-1/2 top-[-10px] z-[5] h-[68px] w-9 -translate-x-1/2 overflow-visible text-[#4a5578] dark:text-[#a9b4d6]">
          <path d="M14 53 L14 8 C14 -3 22 -3 22 2" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 53 C14 62 22 62 22 53 L22 49" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path d="M12.6 50 L12.6 9" stroke="#f2f5ff" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
        </svg>
      </div>
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * A rail of vocabulary cards hung from metal hooks. At rest every card is turned edge-on and they hang close together,
 * One card at a time turns to face you and the others slide apart to make room (on hover, on a
 * tap, or with the arrow keys). Click, or press Enter, to flip it and read the meaning.
 * Drag a card to slide it along the rail: the neighbours get pushed and everything swings back.
 * The card face was drawn by Antigravity; the turning, pushing and swinging is written here.
 */
export default function WordRail() {
  const [active, setActive] = useState<number | null>(null);
  const [flipped, setFlipped] = useState<number | null>(null);
  // How many cards, and how wide each slot is: resting cards fill the rail; when one turns to face you it takes OPEN
  // and the others narrow a little to make room, so the rail never overflows.
  const [layout, setLayout] = useState({ count: 16, rest: 80, act: 66 });
  const activeRef = useRef<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const slide = useRef<(HTMLDivElement | null)[]>([]);
  const tilt = useRef<(HTMLDivElement | null)[]>([]);
  const scroller = useRef<HTMLDivElement | null>(null);
  const section = useRef<HTMLElement | null>(null);

  // The gentle swaying never needs to run while the rail is off screen.
  useEffect(() => {
    const el = section.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.setAttribute("data-inview", String(e.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      // on a narrow screen the rail scrolls, so keep it short; otherwise fill the rail
      if (w < 1000) return setLayout({ count: 12, rest: SLOT, act: SLOT });
      const usable = w - 150;
      const count = clamp(Math.floor(usable / 80), 8, WORDS.length);
      setLayout({ count, rest: usable / count, act: Math.max(48, (usable - OPEN) / (count - 1)) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activate = (i: number) => {
    if (activeRef.current === i) return;
    activeRef.current = i;
    setActive(i);
    setFlipped(null);
  };

  // On a narrow screen the rail scrolls; bring the card that just turned into view.
  useEffect(() => {
    const el = scroller.current;
    if (active === null || !el || el.scrollWidth <= el.clientWidth + 4) return;
    el.scrollTo({ left: active * layout.act + OPEN / 2 - el.clientWidth / 2, behavior: 'smooth' });
  }, [active, layout.act]);

  // Spring simulation, one angle and one x offset per card. Written straight to the DOM so React does not re-render.
  const sim = useRef({
    ang: WORDS.map(() => 0),
    vel: WORDS.map(() => 0),
    x: WORDS.map(() => 0),
    xv: WORDS.map(() => 0),
    drag: -1,
    dx: 0,
    raf: 0,
    last: 0,
  });

  const kick = () => {
    const s = sim.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || s.raf) return;
    const step = (t: number) => {
      const dt = Math.min(0.032, (t - (s.last || t)) / 1000 || 0.016);
      s.last = t;
      let running = s.drag >= 0;
      WORDS.forEach((_, i) => {
        const dist = s.drag >= 0 ? Math.abs(i - s.drag) : 0;
        let angT = 0;
        let xT = 0;
        if (s.drag >= 0) {
          angT = clamp(s.dx / 5, -28, 28) * (dist === 0 ? 1 : 0.7 * 0.55 ** dist);
          xT = clamp(s.dx * 0.5, -90, 90) * (dist === 0 ? 1 : 0.4 ** dist);
        }
        // underdamped spring toward the target: this is what makes it swing and settle
        s.vel[i] += (90 * (angT - s.ang[i]) - 4.2 * s.vel[i]) * dt;
        s.ang[i] += s.vel[i] * dt;
        s.xv[i] += (70 * (xT - s.x[i]) - 11 * s.xv[i]) * dt;
        s.x[i] += s.xv[i] * dt;
        if (Math.abs(s.ang[i]) > 0.04 || Math.abs(s.vel[i]) > 0.04 || Math.abs(s.x[i]) > 0.1 || Math.abs(s.xv[i]) > 0.1) running = true;
        const a = slide.current[i];
        const b = tilt.current[i];
        if (a) a.style.transform = `translateX(${s.x[i].toFixed(2)}px)`;
        if (b) b.style.transform = `rotate(${s.ang[i].toFixed(2)}deg)`;
      });
      if (running) s.raf = requestAnimationFrame(step);
      else {
        s.raf = 0;
        s.last = 0;
      }
    };
    s.raf = requestAnimationFrame(step);
  };

  useEffect(() => {
    const s = sim.current;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  const drag: DragApi = {
    start: (i) => {
      sim.current.drag = i;
      sim.current.dx = 0;
      kick();
    },
    move: (dx) => {
      sim.current.dx = dx;
      kick();
    },
    end: () => {
      sim.current.drag = -1;
      sim.current.dx = 0;
      kick();
    },
  };

  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    let next = i;
    if (e.key === 'ArrowRight') next = Math.min(layout.count - 1, i + 1);
    else if (e.key === 'ArrowLeft') next = Math.max(0, i - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = layout.count - 1;
    else if (e.key === 'Escape') {
      setFlipped(null);
      return;
    } else return;
    e.preventDefault();
    refs.current[next]?.focus();
  };

  const focusIdx = active ?? 0;

  return (
    <section ref={section} data-inview="true" aria-labelledby="rail-title" className="lp-rail overflow-hidden py-8 md:py-10">
      <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
        <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <h2 id="rail-title" className="lp-display text-2xl font-bold md:text-3xl">Từ TOEIC hay gặp, treo sẵn cho bạn.</h2>
          <p className="text-sm font-semibold text-[var(--lp-ink2)]">
            <span className="hidden md:inline">Rê chuột vào thẻ để xoay ra, bấm để lật xem nghĩa, kéo để trượt.</span>
            <span className="md:hidden">Chạm một thẻ để xoay ra, chạm lần nữa để lật xem nghĩa.</span>
          </p>
        </div>

        <div
          ref={scroller}
          className="-mx-5 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0 lg:pb-0 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden"
        >
          <div className="relative w-max min-w-full pt-2">
            {/* the metal rail, with a bracket at each end */}
            <div aria-hidden className="absolute inset-x-3 top-0 z-[2] h-2.5 rounded-full bg-gradient-to-b from-[#dfe5f5] via-[#a9b4d6] to-[#4a5578] shadow-[0_3px_6px_rgba(14,26,69,0.18)] before:absolute before:-left-1 before:-top-1 before:h-[18px] before:w-3 before:rounded before:border-[1.5px] before:border-[#a9b4d6] before:bg-[#dfe5f5] after:absolute after:-right-1 after:-top-1 after:h-[18px] after:w-3 after:rounded after:border-[1.5px] after:border-[#a9b4d6] after:bg-[#dfe5f5] dark:from-[#a9b4d6] dark:via-[#4a5578] dark:to-[#1f2a44] dark:before:border-[#1f2a44] dark:before:bg-[#162042] dark:after:border-[#1f2a44] dark:after:bg-[#162042]" />
            <div className="flex justify-center px-12">
              {WORDS.slice(0, layout.count).map((w, i) => (
                <HangingCard
                  key={w.word}
                  w={w}
                  index={i}
                  active={active === i}
                  flipped={flipped === i}
                  tabbable={focusIdx === i}
                  slotW={active === null ? layout.rest : layout.act}
                  onPointerEnterMouse={() => activate(i)}
                  onFocusCard={() => activate(i)}
                  onClickCard={() => {
                    // the first tap on a resting card turns it; once it faces you, a click flips it
                    if (activeRef.current !== i) activate(i);
                    else setFlipped(flipped === i ? null : i);
                  }}
                  onKey={onKey(i)}
                  register={(el) => {
                    refs.current[i] = el;
                  }}
                  setSlide={(el) => {
                    slide.current[i] = el;
                  }}
                  setTilt={(el) => {
                    tilt.current[i] = el;
                  }}
                  drag={drag}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
