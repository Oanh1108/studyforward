'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Flame, BookOpen, Headphones, Mic } from 'lucide-react';
import { tetCountdown, tetSeason } from '@/lib/tet';
import { useTetMusicContext } from '@/components/learning/tet/useTetMusic';
import { holidayStatusText } from '@/lib/holidayThemes2027';

/** Whether the Admin's holiday setting (not just today's date) currently calls for the Tết look. */
export function useIsTetTheme(): boolean {
  return useTetMusicContext()?.activeHoliday?.id === 'tet_2027';
}

/** Shows its children only while the site is in Tết mode, otherwise `otherwise`. */
export function TetOnly({ children, otherwise = null }: { children: React.ReactNode; otherwise?: React.ReactNode }) {
  return useIsTetTheme() ? <>{children}</> : <>{otherwise}</>;
}

const DAILY_SLOGANS: { lines: [string, string, string]; sub: string }[] = [
  { lines: ['Nghe.', 'Chép.', 'Nhớ.'], sub: 'Học tiếng Anh bằng cách nghe từng câu TOEIC, gõ lại từng từ, rồi ôn đúng lúc sắp quên.' },
  { lines: ['Xuân mới.', 'Tư duy mới.', 'Bứt phá.'], sub: 'Mỗi ngày 15 phút nghe chép và ôn từ vựng giúp bạn tiến bộ vững chắc suốt cả năm.' },
  { lines: ['Ít mà đều.', 'Chậm mà chắc.', 'Nhớ lâu.'], sub: 'Thuật toán SRS nhắc bạn ôn đúng điểm rơi trước khi quên, không còn học trước quên sau.' },
  { lines: ['Nghe kỹ.', 'Gõ đúng.', 'Tiến bộ.'], sub: 'Sai ở đâu hệ thống gạch chân rõ ở đó để tai bạn quen dần với tốc độ bản ngữ.' },
  { lines: ['Mỗi sáng.', 'Một đoạn.', 'Thành thạo.'], sub: 'Biến thói quen 10 phút đầu ngày thành nền tảng tiếng Anh vững vàng.' },
  { lines: ['Khai xuân.', 'Mở khóa.', 'Ngôn ngữ.'], sub: 'Bắt đầu năm mới bằng những bài nghe TOEIC thực tế và sổ từ vựng có AI hỗ trợ.' },
  { lines: ['Không vội.', 'Không bỏ.', 'Vững vàng.'], sub: 'Duy trì chuỗi ngày học liên tục với các phiên ôn tập ngắn gọn, dễ hoàn thành.' },
  { lines: ['Hiểu sâu.', 'Nói chuẩn.', 'Tự tin.'], sub: 'Từ nghe chép chính xác đến luyện nói theo mẫu và hội thoại tình huống cùng AI.' },
  { lines: ['Từ mới.', 'Ngữ cảnh.', 'Ghi sâu.'], sub: 'AI tự động bổ sung nghĩa, phiên âm IPA và câu ví dụ thực tế cho mọi từ bạn lưu.' },
  { lines: ['Một câu.', 'Mỗi ngày.', 'Khác biệt.'], sub: 'Khoảng cách giữa biết và thành thạo chỉ là sự lặp lại thông minh mỗi hôm nay.' },
  { lines: ['Tập trung.', 'Thực hành.', 'Chinh phục.'], sub: 'Lộ trình cá nhân hóa giúp bạn luôn biết bài tiếp theo cần làm là gì.' },
  { lines: ['Tai nhạy.', 'Tay nhanh.', 'Đầu sáng.'], sub: 'Luyện phản xạ nghe – chép trực tiếp với đề TOEIC và video YouTube yêu thích.' },
  { lines: ['Học thật.', 'Dùng thật.', 'Sống thật.'], sub: 'Áp dụng ngay vào công việc, giao tiếp hằng ngày và kỳ thi mục tiêu của bạn.' },
  { lines: ['Bền bỉ.', 'Sáng tạo.', 'Vượt giới hạn.'], sub: '6 trò chơi ôn từ vựng và SRS giúp việc ghi nhớ trở nên nhẹ nhàng, đầy hứng khởi.' },
  { lines: ['Nói rõ.', 'Nghe thấu.', 'Kết nối.'], sub: 'Mở rộng cơ hội nghề nghiệp và tri thức khi tiếng Anh không còn là rào cản.' },
  { lines: ['Từng bước.', 'Nhỏ thôi.', 'Đi xa.'], sub: 'Hoàn thành mục tiêu 25 phút mỗi ngày để thấy điểm XP và vốn từ tăng lên từng tuần.' },
  { lines: ['Đọc hiểu.', 'Nghe chuẩn.', 'Trọn vẹn.'], sub: 'Kết hợp đồng bộ bốn kỹ năng nghe, từ vựng, phát âm và phản xạ giao tiếp.' },
  { lines: ['Sẵn sàng.', 'Bắt đầu.', 'Ngay hôm nay.'], sub: 'Không chờ thời điểm hoàn hảo — tạo tài khoản miễn phí và nghe câu đầu tiên ngay.' },
  { lines: ['Tích lũy.', 'Từng từ.', 'Tỏa sáng.'], sub: 'Mười từ vựng mỗi ngày là hơn ba nghìn từ vững chắc sau một năm kiên trì.' },
  { lines: ['Chủ động.', 'Tự định hướng.', 'Thành công.'], sub: 'Tự chọn tốc độ, chủ đề và lộ trình phù hợp nhất với lịch trình của riêng bạn.' },
  { lines: ['Lắng nghe.', 'Suy ngẫm.', 'Phản hồi.'], sub: 'Công cụ học tập được thiết kế gọn gàng để bạn dồn toàn bộ sự chú ý vào nội dung.' },
  { lines: ['Rèn luyện.', 'Kiểm chứng.', 'Làm chủ.'], sub: 'Theo dõi tiến độ qua bản đồ nhiệt hằng ngày và lịch sử từng lần luyện tập.' },
  { lines: ['Khởi đầu.', 'Nhẹ nhàng.', 'Hiệu quả.'], sub: 'Dù bạn đang ở trình độ A1 hay B2, luôn có bài học vừa sức chờ bạn.' },
  { lines: ['Đam mê.', 'Kỷ luật.', 'Tự do.'], sub: 'Khi tiếng Anh trở thành phản xạ tự nhiên, thế giới cơ hội rộng mở trước mắt.' },
  { lines: ['Ghi chú.', 'Ôn tập.', 'Thành thục.'], sub: 'Lưu lại những câu hay từ video và nhảy tới đúng đoạn âm thanh chỉ với một cú nhấp.' },
  { lines: ['Tinh gọn.', 'Rõ ràng.', 'Tức thì.'], sub: 'Nhận phản hồi từng từ ngay lập tức sau mỗi lần gõ, không mất thời gian dò đáp án.' },
  { lines: ['Thử thách.', 'Kiên định.', 'Chiến thắng.'], sub: 'Vượt qua từng chặng lộ trình từ nền tảng vững chắc đến mục tiêu TOEIC 750+.' },
  { lines: ['Sáng tạo.', 'Linh hoạt.', 'Thông minh.'], sub: 'Học qua thẻ flashcard, trắc nghiệm, nghe gõ hoặc các mini game đối kháng trí nhớ.' },
  { lines: ['Ấm áp.', 'Rộn ràng.', 'Phát triển.'], sub: 'Đón mùa xuân mới cùng không gian học tập tràn đầy năng lượng tích cực mỗi ngày.' },
  { lines: ['Vững nền.', 'Chắc nhịp.', 'Bứt tốc.'], sub: 'Ôn lại đúng những câu từng sai để biến điểm yếu hôm qua thành thế mạnh hôm nay.' },
  { lines: ['Đơn giản.', 'Thực tế.', 'Bền vững.'], sub: 'Mọi tính năng cốt lõi đều miễn phí để ai cũng có thể tự học tiếng Anh bài bản.' },
];

/** Slogans about spring: only for the Tết look, not for the other days of the year. */
const SPRING_SLOGAN = /xuân/i;
const OTHER_DAYS_SLOGANS = DAILY_SLOGANS.filter((s) => !SPRING_SLOGAN.test(`${s.lines.join(' ')} ${s.sub}`));

function getDailySloganIndex(date: Date, pool: unknown[]): number {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return ((dayNumber % pool.length) + pool.length) % pool.length;
}

/** Daily rotating slogan so every calendar day displays a unique headline + subtitle without repeats. */
export function DailyHeroSlogan() {
  const [today, setToday] = useState<Date | null>(null);
  const theme = useTetMusicContext();
  // the holiday the site is dressed for (set by the Admin, or by the calendar); none on an ordinary day
  const holiday = theme?.activeHoliday ?? null;
  const isTet = holiday?.id === 'tet_2027';

  useEffect(() => {
    setToday(new Date());
  }, []);

  const pool = isTet ? DAILY_SLOGANS : OTHER_DAYS_SLOGANS;
  const slogan = pool[today ? getDailySloganIndex(today, pool) : 0];
  const todayLabel = today ? today.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) : 'Hôm nay';
  // Tết keeps its own line; every other holiday says its greeting or counts the days; the Admin's own words win
  const message =
    holiday && today
      ? theme?.siteTheme.customGreeting?.trim() || (isTet ? 'Thông điệp khai xuân hôm nay · Mỗi ngày một câu truyền cảm hứng mới để bạn giữ nhịp tự học tiếng Anh.' : holidayStatusText(holiday, today))
      : null;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {slogan.lines.map((word, i) => {
          const clean = word.replace(/\.$/, '');
          const isLast = i === 2;
          return (
            <React.Fragment key={clean}>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs sm:text-sm font-extrabold tracking-tight transition-transform hover:-translate-y-0.5 ${
                  isLast
                    ? 'bg-[var(--lp-brand)] text-[var(--lp-on-brand)] shadow-sm'
                    : 'border border-[var(--lp-mark)] bg-[var(--lp-card)] text-[var(--lp-ink)]'
                }`}
              >
                <span className={`text-[10px] tabular-nums ${isLast ? 'opacity-80' : 'text-[var(--lp-ink2)]'}`}>
                  0{i + 1}
                </span>
                {clean}
              </span>
              {i < 2 && <span aria-hidden="true" className="text-xs font-bold text-[var(--lp-brand)]">→</span>}
            </React.Fragment>
          );
        })}
      </div>

      <h1 className="lp-display text-[clamp(1.9rem,3.3vw,3.15rem)] font-extrabold leading-[1.18] tracking-[-0.03em] text-[var(--lp-ink)]">
        <span className="sr-only">Học tiếng Anh và luyện nghe TOEIC bằng nghe chép: </span>{slogan.sub}
      </h1>

      {holiday && message && (
        <div className="mt-6 flex items-center gap-3.5 border-l-4 border-[var(--lp-brand)] pl-4">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-[var(--lp-brand)] bg-[var(--lp-soft)] text-[9px] font-black leading-tight text-[var(--lp-brand)]"
          >
            <span>NGÀY</span>
            <span className="tabular-nums text-[11px]">{todayLabel}</span>
          </div>
          <p className="text-sm font-medium leading-snug text-[var(--lp-ink2)]">
            <span aria-hidden="true">{holiday.emoji} </span>
            {message}
          </p>
        </div>
      )}
    </div>
  );
}

/** Smooth 60fps canvas golden sparks & bokeh lanterns for the Tết showcase. */
function TetParticlesCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
    };
    resize();
    window.addEventListener('resize', resize);

    const sparks = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + (i % 4) * 1.1,
      vy: -(0.0004 + (i % 5) * 0.0002),
      vx: (Math.random() - 0.5) * 0.0003,
      gold: i % 3 !== 0,
      phase: Math.random() * Math.PI * 2,
    }));

    const draw = (t: number) => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      for (const s of sparks) {
        s.y += s.vy;
        s.x += s.vx + Math.sin(t * 0.001 + s.phase) * 0.0002;
        if (s.y < -0.05) s.y = 1.05;
        if (s.x < 0) s.x = 1;
        if (s.x > 1) s.x = 0;

        const alpha = 0.45 + 0.4 * Math.sin(t * 0.002 + s.phase);
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r * window.devicePixelRatio, 0, Math.PI * 2);
        ctx.fillStyle = s.gold ? `rgba(251, 191, 36, ${alpha})` : `rgba(251, 113, 133, ${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />;
}

/** React Bits style Scroll Progress Bar in Tết Crimson-Gold gradient. */
export function TetScrollProgress() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setPct(h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div
        className="h-full bg-gradient-to-r from-[var(--lp-brand)] to-[var(--lp-mark)] transition-[width] duration-100"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** 21st.dev / React Bits inspired 3D Tilt + Mouse Spotlight Card. */
export function SpotlightTiltCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = (y / rect.height - 0.5) * -5;
    const ry = (x / rect.width - 0.5) * 5;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`group relative overflow-hidden rounded-3xl border border-[var(--lp-line)] bg-[var(--lp-card)] transition-transform duration-300 ease-out will-change-transform ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--lp-mark) 28%, transparent), color-mix(in srgb, var(--lp-brand) 8%, transparent) 45%, transparent 72%)',
        }}
      />
      {children}
    </div>
  );
}

/** Kinetic Tết Countdown Badge with ShinyText sweep (React Bits ShinyText). */
export function TetHeroBadge() {
  const [label, setLabel] = useState('✦ Không khí Tết · Nghe chép TOEIC · SRS · AI');

  useEffect(() => {
    const season = tetSeason(new Date());
    if (season) {
      setLabel(`✦ ${tetCountdown(season)} · Khai xuân bứt phá tiếng Anh`);
    }
  }, []);

  return (
    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--lp-mark)] bg-[var(--lp-soft)] px-4 py-1.5 text-xs sm:text-sm font-bold text-[var(--lp-brand)] shadow-xs">
      <Sparkles className="h-4 w-4 text-[var(--lp-brand)] shrink-0" />
      <span className="lp-tet-shiny">{label}</span>
    </div>
  );
}

const MARQUEE_TAGS = [
  '✦ Nghe chép TOEIC chuẩn xác từng từ',
  '✦ Tóm tắt Video & Audio chấm % hiểu bài',
  '✦ Bật Mic nói Tiếng Việt hoặc English',
  '✦ Ôn tập ngắt quãng SRS thông minh',
  '✦ 6 Trò chơi từ vựng tương tác',
  '✦ Không khí Tết Đinh Mùi 2027',
];

/** Continuous scrolling ribbon (React Bits Velocity/Marquee style). */
export function TetMarqueeRibbon() {
  return (
    <div aria-hidden="true" className="relative overflow-hidden border-y border-[var(--lp-mark)] bg-[var(--lp-band)] py-2.5 text-xs sm:text-sm font-bold text-[var(--lp-band-ink)]">
      <div className="lp-tet-marquee gap-10 whitespace-nowrap">
        {[...MARQUEE_TAGS, ...MARQUEE_TAGS].map((tag, i) => (
          <span key={i} className="inline-flex items-center gap-2 tracking-wide">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

const FLASHCARDS = [
  { word: 'Prosperity', ipa: '/prɒsˈper.ə.ti/', vi: 'Sự thịnh vượng & phát đạt' },
  { word: 'Perseverance', ipa: '/ˌpɜː.sɪˈvɪər.əns/', vi: 'Sự kiên trì bền bỉ' },
  { word: 'Breakthrough', ipa: '/ˈbreɪk.θruː/', vi: 'Bước đột phá mới' },
];

const TYPING_SENTENCE = 'Where can I find the quarterly sales report?';

/** Animated Bento Grid with live canvas particles, auto-typing dictation, % meter, and flipping flashcard. */
export function TetBentoGallery() {
  const [typedLen, setTypedLen] = useState(14);
  const [scorePct, setScorePct] = useState(88);
  const [cardIdx, setCardIdx] = useState(0);

  // Live animations across the bento cards
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const typingTimer = setInterval(() => {
      setTypedLen((n) => (n >= TYPING_SENTENCE.length + 8 ? 6 : n + 1));
    }, 110);
    const cardTimer = setInterval(() => {
      setCardIdx((i) => (i + 1) % FLASHCARDS.length);
      setScorePct((p) => (p === 92 ? 84 : p === 84 ? 96 : 92));
    }, 3200);
    return () => {
      clearInterval(typingTimer);
      clearInterval(cardTimer);
    };
  }, []);

  const currentCard = FLASHCARDS[cardIdx];

  return (
    <section aria-label="Hoạt động học tập ngày Tết" className="mx-auto w-full max-w-[1920px] px-5 py-8 sm:px-8 md:py-12 lg:px-10">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[var(--lp-brand)]">
            <Sparkles className="h-3.5 w-3.5" /> Khai Xuân 2027 · Trải nghiệm sống động
          </p>
          <h2 className="lp-h2 mt-2">Học tiếng Anh giữa không khí Tết chuyển động.</h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[var(--lp-ink2)] sm:text-base">
          Nghe chép từng từ, tóm tắt bằng giọng nói và ôn flashcard thông minh.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {/* CARD 1: Live Canvas Fireworks / Ken Burns */}
        <SpotlightTiltCard className="lg:col-span-2 lg:row-span-2 min-h-[320px] lg:min-h-[440px]">
          <img
            src="/tet/photo-hero.jpg"
            alt="Đèn lồng đỏ và hoa đào chuyển động trong nắng xuân"
            className="lp-tet-kenburns absolute inset-0 h-full w-full object-cover"
          />
          <TetParticlesCanvas />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#2a0408]/92 via-[#2a0408]/35 to-black/15" />

          <div className="relative z-20 flex h-full flex-col justify-between p-5 text-white sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/40 px-3 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-md">
                <Flame className="h-3.5 w-3.5 text-amber-300" /> Không khí Xuân
              </span>
            </div>

            <div className="mt-14">
              <h3 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
                Đón Tết rộn ràng, giữ vững chuỗi ngày học
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-amber-50/85 sm:text-sm">
                Mỗi ngày một chút nghe chép và ôn từ, giữ chuỗi học xuyên suốt mùa Tết.
              </p>
            </div>
          </div>
        </SpotlightTiltCard>

        {/* CARD 2: Live Typing Dictation & Soundwave */}
        <SpotlightTiltCard className="min-h-[215px]">
          <img
            src="/tet/photo-lanterns.jpg"
            alt="Phố đèn lồng đêm xuân"
            loading="lazy"
            className="lp-tet-kenburns absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#2a0408]/95 via-[#2a0408]/75 to-[#2a0408]/40" />
          <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/35 px-3 py-1 text-[11px] font-bold text-amber-200">
                <Headphones className="h-3.5 w-3.5 text-amber-300" /> Nghe chép trực tiếp
              </span>
              <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                {[0.5, 0.9, 0.4, 1, 0.65].map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-amber-300"
                    style={{
                      height: `${h * 100}%`,
                      animation: 'lp-tet-eq 0.9s ease-in-out infinite',
                      animationDelay: `${i * 120}ms`,
                    }}
                  />
                ))}
              </span>
            </div>

            <div className="my-3 rounded-xl border border-white/15 bg-black/45 p-3 font-mono text-xs text-amber-100 backdrop-blur-md">
              <span className="text-amber-300/80">&gt; </span>
              <span>{TYPING_SENTENCE.slice(0, Math.min(typedLen, TYPING_SENTENCE.length))}</span>
              <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-amber-300 align-middle" />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-white">Gõ lại &amp; chấm từng từ</h3>
              <p className="mt-0.5 text-xs text-amber-50/80">Tự động ngắt câu YouTube và TOEIC 2023–2026.</p>
            </div>
          </div>
        </SpotlightTiltCard>

        {/* CARD 3: Live Mic & % Comprehension Summary Meter */}
        <SpotlightTiltCard className="min-h-[215px]">
          <img
            src="/tet/photo-study.jpg"
            alt="Bàn học ngày Tết"
            loading="lazy"
            className="lp-tet-kenburns absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#2a0408]/95 via-[#2a0408]/75 to-[#2a0408]/40" />
          <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/35 px-3 py-1 text-[11px] font-bold text-amber-200">
                <Mic className="h-3.5 w-3.5 text-amber-300 animate-pulse" /> Mic &amp; Tóm tắt AI
              </span>
              <span className="rounded-full bg-emerald-500/25 border border-emerald-300/40 px-2.5 py-0.5 text-xs font-black tabular-nums text-emerald-200">
                Hiểu {scorePct}%
              </span>
            </div>

            <div className="my-2.5 space-y-1.5 rounded-xl border border-white/15 bg-black/40 p-3 backdrop-blur-md">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-200">
                <span>Tiến độ nắm ý chính</span>
                <span className="tabular-nums">{scorePct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-700"
                  style={{ width: `${scorePct}%` }}
                />
              </div>
            </div>

            <div>
              <h3 className="text-base font-extrabold text-white">Nói hoặc viết tóm tắt</h3>
              <p className="mt-0.5 text-xs text-amber-50/80">Hỗ trợ cả Tiếng Việt &amp; English kèm gợi ý ý thiếu.</p>
            </div>
          </div>
        </SpotlightTiltCard>

        {/* CARD 4: Animated Rotating Tết Vocabulary Flashcard */}
        <SpotlightTiltCard className="lg:col-span-2 min-h-[210px]">
          <img
            src="/tet/photo-lifestyle.jpg"
            alt="Góc bàn Tết có cây quất, bánh chưng và máy tính"
            loading="lazy"
            className="lp-tet-kenburns absolute inset-0 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#2a0408]/95 via-[#2a0408]/75 to-[#2a0408]/35" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-4 p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div className="max-w-xs space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/35 px-3 py-1 text-[11px] font-bold text-amber-200">
                <BookOpen className="h-3.5 w-3.5 text-amber-300" /> Từ vựng &amp; SRS động
              </span>
              <h3 className="text-lg font-extrabold leading-snug text-white">Hái lộc từ mới mỗi ngày</h3>
              <p className="text-xs leading-relaxed text-amber-50/85">
                6 trò chơi ôn tập sinh động giúp biến từ mới thành phản xạ nhớ lâu.
              </p>
            </div>

            <div
              key={currentCard.word}
              className="w-full sm:w-64 rounded-2xl border border-amber-300/45 bg-black/50 p-4 backdrop-blur-md animate-fade-up"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Thẻ tự động · {cardIdx + 1}/{FLASHCARDS.length}</p>
              <p className="mt-1 text-xl font-black text-white">{currentCard.word}</p>
              <p className="text-xs font-mono text-amber-200/80">{currentCard.ipa}</p>
              <p className="mt-2 border-t border-white/15 pt-2 text-xs font-semibold text-amber-50">{currentCard.vi}</p>
            </div>
          </div>
        </SpotlightTiltCard>
      </div>
    </section>
  );
}
