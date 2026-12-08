'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Flame, BookOpen, Headphones } from 'lucide-react';
import { tetCountdown, tetSeason } from '@/lib/tet';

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

function getDailySloganIndex(date: Date): number {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return ((dayNumber % DAILY_SLOGANS.length) + DAILY_SLOGANS.length) % DAILY_SLOGANS.length;
}

/** Daily rotating slogan so every calendar day displays a unique headline + subtitle without repeats. */
export function DailyHeroSlogan() {
  const [idx, setIdx] = useState(0);
  const [todayLabel, setTodayLabel] = useState('Hôm nay');
  const [isTet, setIsTet] = useState(false);

  useEffect(() => {
    const now = new Date();
    setIdx(getDailySloganIndex(now));
    setTodayLabel(
      now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
    );
    setIsTet(tetSeason(now) !== null);
  }, []);

  const slogan = DAILY_SLOGANS[idx];

  return (
    <div>
      {/* 3-step rhythmic keyword trail */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {slogan.lines.map((word, i) => {
          const clean = word.replace(/\.$/, '');
          const isLast = i === 2;
          return (
            <React.Fragment key={clean}>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs sm:text-sm font-extrabold tracking-tight transition-transform hover:-translate-y-0.5 ${
                  isLast
                    ? 'bg-gradient-to-r from-[#c81e2c] to-[#e03e2d] text-white shadow-sm shadow-red-900/20'
                    : 'border border-amber-400/50 bg-[var(--lp-card)]/90 text-[#881337] dark:text-amber-200'
                }`}
              >
                <span className={`text-[10px] tabular-nums ${isLast ? 'text-amber-200' : 'text-amber-600 dark:text-amber-400'}`}>
                  0{i + 1}
                </span>
                {clean}
              </span>
              {i < 2 && (
                <span aria-hidden="true" className="text-xs font-bold text-amber-500">→</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Main editorial headline */}
      <h1 className="lp-display text-[clamp(1.9rem,3.3vw,3.15rem)] font-extrabold leading-[1.18] tracking-[-0.03em] text-[var(--lp-ink)]">
        <span className="sr-only">Học tiếng Anh và luyện nghe TOEIC bằng nghe chép: </span>
        {slogan.sub}
      </h1>

      {/* Traditional Tet seal + daily stamp */}
      {isTet && (
        <div className="mt-6 flex items-center gap-3.5 border-l-4 border-[#c81e2c] pl-4">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-[#c81e2c] bg-[#c81e2c]/8 text-[9px] font-black leading-tight text-[#b0121f] dark:border-amber-400 dark:text-amber-300"
          >
            <span>NGÀY</span>
            <span className="tabular-nums text-[11px]">{todayLabel}</span>
          </div>
          <p className="text-sm font-medium leading-snug text-[var(--lp-ink2)]">
            Thông điệp khai xuân hôm nay · Mỗi ngày một câu truyền cảm hứng mới để bạn giữ nhịp tự học tiếng Anh.
          </p>
        </div>
      )}
    </div>
  );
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
        className="h-full bg-gradient-to-r from-[#c81e2c] via-[#fbbf24] to-[#e11d48] transition-[width] duration-100"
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
    const rx = ((y / rect.height) - 0.5) * -6;
    const ry = ((x / rect.width) - 0.5) * 6;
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
      className={`group relative overflow-hidden rounded-3xl border border-amber-300/40 bg-[var(--lp-card)] transition-transform duration-300 ease-out will-change-transform ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(251, 191, 36, 0.22), rgba(200, 30, 44, 0.08) 45%, transparent 72%)',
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
    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-gradient-to-r from-red-500/10 via-amber-400/15 to-red-500/10 px-4 py-1.5 text-xs sm:text-sm font-bold text-[#a8141f] shadow-xs dark:border-amber-300/30 dark:text-amber-200">
      <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
      <span className="lp-tet-shiny">{label}</span>
    </div>
  );
}

const BENTO_ITEMS = [
  {
    src: '/tet/photo-hero.jpg',
    alt: 'Đèn lồng đỏ và hoa đào nở rộ trong nắng sớm ngày Tết',
    badge: 'Không khí Xuân',
    title: 'Đón Tết rộn ràng, giữ vững chuỗi ngày học',
    desc: 'Chỉ 15 phút mỗi sáng cùng nhạc Tết nhẹ nhàng và lộ trình học cá nhân hóa.',
    icon: Flame,
    span: 'lg:col-span-2 lg:row-span-2 min-h-[280px] lg:min-h-[420px]',
  },
  {
    src: '/tet/photo-study.jpg',
    alt: 'Bàn học ngày Tết với sổ từ vựng, tách trà ấm và cành hoa mai',
    badge: 'Sổ từ vựng AI',
    title: 'Ghi chép & nhớ sâu mỗi ngày',
    desc: 'AI tự điền nghĩa, phiên âm IPA và ví dụ thực tế ngay khi bạn lưu từ.',
    icon: BookOpen,
    span: 'min-h-[200px]',
  },
  {
    src: '/tet/photo-lanterns.jpg',
    alt: 'Phố đèn lồng đỏ rực lung linh trong đêm hội Tết',
    badge: 'Nghe chép & Shadowing',
    title: 'Luyện nghe TOEIC & YouTube',
    desc: 'Tự động ngắt từng câu, che phụ đề và chấm từng từ bạn gõ lại.',
    icon: Headphones,
    span: 'min-h-[200px]',
  },
  {
    src: '/tet/photo-lifestyle.jpg',
    alt: 'Góc bàn Tết ấm áp với bánh chưng xanh, chậu quất và máy tính học tập',
    badge: 'Thói quen bền vững',
    title: 'Học mọi lúc, mọi thiết bị',
    desc: 'Đồng bộ tiến độ, SRS nhắc ôn đúng điểm rơi trước khi quên.',
    icon: Sparkles,
    span: 'lg:col-span-2 min-h-[210px]',
  },
] as const;

/** Editorial Bento Grid inspired by 21st.dev with photorealistic Tết imagery & 3D Tilt Spotlight. */
export function TetBentoGallery() {
  return (
    <section aria-label="Không khí học tập ngày Tết" className="mx-auto w-full max-w-[1920px] px-5 py-8 sm:px-8 md:py-12 lg:px-10">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#c81e2c] dark:text-amber-300">
            <Sparkles className="h-3.5 w-3.5" /> Khai Xuân 2027 · Bứt phá mục tiêu
          </p>
          <h2 className="lp-h2 mt-2">Học tiếng Anh giữa không khí Tết ấm áp.</h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[var(--lp-ink2)] sm:text-base">
          Kết hợp trải nghiệm luyện nghe chép chuẩn xác, hiệu ứng tương tác mượt mà và không gian mùa xuân đầy cảm hứng.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {BENTO_ITEMS.map(({ src, alt, badge, title, desc, icon: Icon, span }) => (
          <SpotlightTiltCard key={src} className={span}>
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#2a0408]/90 via-[#2a0408]/35 to-black/10 transition-opacity group-hover:from-[#3d060c]/95"
            />
            <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white sm:p-6">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/35 px-3 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-md">
                <Icon className="h-3.5 w-3.5 text-amber-300" />
                {badge}
              </span>
              <div className="mt-12">
                <h3 className="text-lg font-extrabold leading-snug text-white sm:text-xl">{title}</h3>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-amber-50/85 sm:text-sm">{desc}</p>
              </div>
            </div>
          </SpotlightTiltCard>
        ))}
      </div>
    </section>
  );
}
