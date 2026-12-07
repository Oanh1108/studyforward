import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ChevronDown } from 'lucide-react';
import { siteUrl } from '@/lib/siteUrl';
import { TOEIC_TESTS } from '@/lib/dictation/toeic';
import { landingFontClasses } from '@/components/landing/fonts';
import LandingHeader from '@/components/landing/LandingHeader';
import LandingLogo from '@/components/landing/LandingLogo';
import AuthRedirect from '@/components/landing/AuthRedirect';
import StartLink from '@/components/landing/StartLink';
import HeroSheet from '@/components/landing/HeroSheet';
import DictationDemo from '@/components/landing/DictationDemo';
import FeaturePreviews from '@/components/landing/FeaturePreviews';
import ProductShots from '@/components/landing/ProductShots';
import CountStat from '@/components/landing/CountStat';

const TITLE = 'Học tiếng Anh và luyện nghe TOEIC bằng nghe chép | StudyForward';
const DESCRIPTION =
  'Luyện nghe TOEIC bằng cách nghe từng câu và gõ lại, đối chiếu từng từ. Sổ từ vựng có AI, ôn tập ngắt quãng SRS, luyện nói và hội thoại với AI. Miễn phí.';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/',
    siteName: 'StudyForward',
    locale: 'vi_VN',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'StudyForward: Nghe. Chép. Nhớ.' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og-image.png'] },
};

const WORDS = ['negotiate', 'invoice', 'deadline', 'reservation', 'merchandise', 'itinerary', 'quarterly', 'colleague', 'renovation', 'registration', 'itemize', 'subsidiary'];

// Real figures, computed from the data the app ships with.
const TEST_COUNT = TOEIC_TESTS.length;
const CLIP_COUNT = TOEIC_TESTS.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.segments.length, 0), 0);

const STATS = [
  { value: TEST_COUNT, label: 'đề TOEIC nghe chép', note: 'Part 1 và Part 2, 2023 đến 2026' },
  { value: CLIP_COUNT, label: 'đoạn nghe chép', note: 'cắt sẵn từ các đề, nghe lại tùy ý' },
  { value: 6, label: 'trò chơi ôn từ', note: 'ghép cặp, xếp chữ, nổ khối…' },
  { value: 4, label: 'chế độ học từ', note: 'thẻ, trắc nghiệm, gõ, nghe' },
];

const METHOD = [
  { n: '01', title: 'Nghe', text: 'Mở một đề TOEIC và nghe từng câu. Nghe lại bao nhiêu lần tùy ý, chậm hay nhanh tùy bạn.' },
  { n: '02', title: 'Chép', text: 'Gõ lại đúng những gì nghe được. Hệ thống gạch từ sai, hiện từ đúng và cho bạn điểm từng câu.' },
  { n: '03', title: 'Nhớ', text: 'Từ chưa biết vào sổ từ vựng, AI điền nghĩa và ví dụ. SRS nhắc bạn ôn đúng lúc sắp quên.' },
];

const FEATURES = [
  { n: '01', title: 'Nghe chép TOEIC', text: `${TEST_COUNT} đề, Part 1 và Part 2. Đối chiếu từng từ, lưu tiến độ để học tiếp lần sau.`, tag: 'Nghe' },
  { n: '02', title: 'Sổ từ vựng có AI', text: 'Dán danh sách hoặc nhập Excel. AI điền nghĩa, từ loại, phiên âm và câu ví dụ.', tag: 'Từ vựng' },
  { n: '03', title: 'Ôn tập ngắt quãng', text: 'SRS nhắc ôn đúng lúc. Học bằng thẻ, trắc nghiệm, gõ, nghe hoặc 6 trò chơi.', tag: 'Ghi nhớ' },
  { n: '04', title: 'Luyện nói theo tình huống', text: 'Nói theo câu mẫu của từng chủ đề và nghe lại chính mình ngay trên trình duyệt.', tag: 'Nói' },
  { n: '05', title: 'Hội thoại với AI', text: 'Trò chuyện theo tình huống như sân bay, khách sạn, công sở và nhận gợi ý sửa câu.', tag: 'Nói' },
  { n: '06', title: 'Lộ trình và tập trung', text: 'Kiểm tra đầu vào, lộ trình cá nhân, đồng hồ tập trung, ghi chú và việc cần làm.', tag: 'Kế hoạch' },
];

const FAQS = [
  { q: 'StudyForward có miễn phí không?', a: 'Hiện tại StudyForward cung cấp miễn phí các tính năng cốt lõi như tạo sổ từ vựng, học qua flashcard và ôn tập ngắt quãng (SRS).' },
  { q: 'Nghe chép TOEIC hoạt động thế nào?', a: 'Bạn nghe từng câu trong đề, gõ lại những gì nghe được, rồi hệ thống đối chiếu với đáp án và chỉ ra từng từ đúng hoặc sai để bạn nghe lại.' },
  { q: 'Làm sao để AI bổ sung từ vựng tự động?', a: 'Khi bạn dán một danh sách từ (hoặc nhập file Excel), chỉ cần chọn dùng AI để dịch và điền tự động. Hệ thống sẽ tìm nghĩa tiếng Việt, phiên âm và ví dụ phù hợp.' },
  { q: 'Hệ thống gợi ý ôn tập (SRS) hoạt động thế nào?', a: 'Mỗi khi học hoặc ôn một từ, bạn tự đánh giá mức độ nhớ (Dễ, Tốt, Khó, Cần học lại). Thuật toán sẽ đưa từ đó vào danh sách đến hạn ôn sau một khoảng thời gian phù hợp.' },
  { q: 'Tôi có thể dùng trên điện thoại không?', a: 'Có. Giao diện responsive và hiển thị tốt trên thiết bị di động, bạn có thể ôn từ vựng mọi lúc ngay trên trình duyệt.' },
];

const NAV = [
  { href: '#features', label: 'Tính năng' },
  { href: '#how', label: 'Cách học' },
  { href: '#faq', label: 'Hỏi đáp' },
];

const structuredData = [
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'StudyForward', url: siteUrl, inLanguage: 'vi' },
  { '@context': 'https://schema.org', '@type': 'Organization', name: 'StudyForward', url: siteUrl, logo: `${siteUrl}/brand-logo.png` },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  },
];

/** Words that fade and unblur in sequence. Pure CSS, so the text never waits for JavaScript. */
function AnimatedWords({ text, step = 38 }: { text: string; step?: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(' ').map((w, i) => (
          <span key={i} className="lp-word" style={{ animationDelay: `${300 + i * step}ms` }}>{w}&nbsp;</span>
        ))}
      </span>
    </>
  );
}

const primaryBtn =
  'group inline-flex items-center justify-center gap-2 rounded-full bg-[var(--lp-brand)] px-7 py-3.5 text-base font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)]';

export default function LandingPage() {
  return (
    <div className={`lp ${landingFontClasses} min-h-screen`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <AuthRedirect />
      <LandingHeader />

      <main>
        {/* HERO */}
        <div className="relative isolate">
        <div aria-hidden className="lp-mesh absolute inset-0 -z-10" />
        <section className="mx-auto grid w-full max-w-[1920px] items-center gap-14 px-5 pb-20 pt-32 sm:px-8 md:pt-40 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-10 lg:pb-28">
          <div>
            <p className="lp-shine mb-7 inline-block text-sm font-semibold">Nghe chép TOEIC · Ôn tập SRS · Luyện nói với AI</p>

            <h1 className="lp-h1">
              <span className="sr-only">Học tiếng Anh và luyện nghe TOEIC bằng nghe chép: </span>
              <span aria-hidden className="block">
                <span className="flex items-end gap-3">
                  Nghe.
                  <span className="mb-[0.14em] flex h-[0.5em] items-end gap-[0.045em]">
                    {[0.5, 1, 0.65, 0.9, 0.4].map((s, i) => (
                      <span key={i} className="lp-eq-bar block w-[0.06em] rounded-full bg-[var(--lp-brand)]" style={{ height: `${s * 100}%`, animationDelay: `${i * 130}ms` }} />
                    ))}
                  </span>
                </span>
                <span className="relative inline-block">
                  Chép.
                  <svg viewBox="0 0 320 22" preserveAspectRatio="none" className="absolute -bottom-[0.02em] left-0 h-[0.16em] w-full overflow-visible text-[var(--lp-red)]">
                    <path className="lp-pen-line" d="M3 14 C 40 4, 80 20, 120 11 S 200 3, 240 12 S 300 16, 317 7" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="block"><span className="lp-swipe">Nhớ.</span></span>
              </span>
            </h1>

            <p className="mt-9 max-w-[34rem] text-lg leading-relaxed text-[var(--lp-ink2)] md:text-xl">
              <AnimatedWords text="Học tiếng Anh bằng cách nghe từng câu TOEIC, gõ lại từng từ, rồi ôn đúng lúc sắp quên." />
            </p>

            <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <StartLink className={primaryBtn}>
                Bắt đầu học miễn phí
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
              </StartLink>
              <a href="#demo" className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-6 py-3.5 text-base font-bold text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-mark)] hover:text-[var(--lp-markink)]">
                Thử nghe chép ngay <ArrowDown className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </div>

          <div className="lg:pl-4">
            <HeroSheet />
          </div>
        </section>
        </div>

        {/* WORD TICKER */}
        <section aria-label="Từ vựng TOEIC thường gặp" className="lp-ticker-wrap overflow-hidden border-y border-[var(--lp-line)] py-4">
          <div className="lp-ticker flex w-max gap-12" aria-hidden>
            {[...WORDS, ...WORDS].map((w, i) => (
              <span key={i} className="lp-display flex items-center gap-12 whitespace-nowrap text-2xl font-semibold text-[var(--lp-ink2)]">
                {w}
                <span className="h-2 w-2 rotate-45 bg-[var(--lp-mark)]" />
              </span>
            ))}
          </div>
        </section>

        {/* TRY IT */}
        <section id="demo" className="mx-auto w-full max-w-[1920px] px-5 py-24 sm:px-8 md:py-32 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
            <div>
              <p className="lp-eyebrow mb-4">Thử ngay, không cần đăng ký</p>
              <h2 className="lp-h2">Nghe một câu. Gõ lại. Xem mình sai ở đâu.</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-[var(--lp-ink2)]">
                Đây chính là cách bạn luyện mỗi ngày trong StudyForward, thu nhỏ vào một câu. Giọng đọc do trình duyệt của bạn tạo ra.
              </p>
            </div>
            <div className="lp-frame rounded-[2rem] border border-[var(--lp-line)] p-3 sm:p-5">
              <DictationDemo />
            </div>
          </div>
        </section>

        <ProductShots />

        {/* METHOD */}
        <section id="how" className="mx-auto w-full max-w-[1920px] border-t border-[var(--lp-line)] px-5 py-24 sm:px-8 md:py-32 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="lp-eyebrow mb-4">Cách học</p>
              <h2 className="lp-h2">Mỗi ngày 15 phút, ba việc nhỏ.</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-[var(--lp-ink2)]">
                Một vòng học đủ gọn để duy trì, và đủ rõ để bạn thấy mình nghe được nhiều hơn mỗi tuần.
              </p>
            </div>
            <ol className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
              {METHOD.map((m) => (
                <li key={m.n} className="grid gap-4 py-9 sm:grid-cols-[5.5rem_1fr] sm:gap-8">
                  <span className="lp-display text-5xl font-extrabold tabular-nums text-[var(--lp-brand)]">{m.n}</span>
                  <div>
                    <h3 className="lp-display text-3xl font-bold">{m.title}</h3>
                    <p className="mt-2 max-w-lg text-lg leading-relaxed text-[var(--lp-ink2)]">{m.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="border-y border-[var(--lp-line)] py-24 md:py-32">
          <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
            <div className="mb-14 max-w-3xl">
              <p className="lp-eyebrow mb-4">Tính năng</p>
              <h2 className="lp-h2">Sáu công cụ cho một mục tiêu: nghe được và nhớ lâu.</h2>
            </div>
            <ul className="border-t border-[var(--lp-line)]">
              {FEATURES.map((f) => (
                <li key={f.n} className="lp-row grid items-baseline gap-x-8 gap-y-2 border-b border-[var(--lp-line)] px-2 py-7 sm:grid-cols-[4rem_1.1fr_1.4fr_7rem] sm:px-4">
                  <span className="text-sm font-bold tabular-nums text-[var(--lp-ink2)]">{f.n}</span>
                  <h3 className="lp-display text-2xl font-bold md:text-3xl"><span className="lp-row-title">{f.title}</span></h3>
                  <p className="text-base leading-relaxed text-[var(--lp-ink2)]">{f.text}</p>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--lp-ink2)] sm:text-right">{f.tag}</span>
                </li>
              ))}
            </ul>
            <FeaturePreviews />
          </div>
        </section>

        {/* NUMBERS */}
        <section className="bg-[var(--lp-band)] py-20 md:py-24">
          <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
            <p className="lp-eyebrow mb-10 !text-slate-300">Có sẵn khi bạn đăng ký</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4 md:gap-x-10">
              {STATS.map((s) => (
                <CountStat key={s.label} value={s.value} label={s.label} note={s.note} />
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto w-full max-w-[1920px] px-5 py-24 sm:px-8 md:py-32 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="lp-eyebrow mb-4">Hỏi đáp</p>
              <h2 className="lp-h2">Những điều bạn hay hỏi.</h2>
            </div>
            <div className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-bold [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-[var(--lp-ink2)] transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="max-w-2xl pb-6 text-base leading-relaxed text-[var(--lp-ink2)]">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* FINAL CTA + FOOTER */}
      <footer className="bg-[var(--lp-band)] text-slate-300">
        <div className="mx-auto w-full max-w-[1920px] px-5 pb-10 pt-24 sm:px-8 md:pt-32 lg:px-10">
          <h2 className="lp-h1 max-w-4xl text-white !text-[clamp(3rem,7vw,6.5rem)]">
            Nghe câu <span className="lp-swipe [--lp-swipe-from:#fff]">đầu tiên.</span>
          </h2>
          <p className="mt-7 max-w-lg text-lg leading-relaxed">Tạo tài khoản miễn phí và bắt đầu một lượt nghe chép ngay hôm nay.</p>
          <StartLink className="group mt-9 inline-flex items-center gap-2 rounded-full bg-[var(--lp-brand)] px-8 py-4 text-lg font-bold text-[var(--lp-on-brand)] transition-transform hover:-translate-y-0.5">
            Tạo tài khoản miễn phí <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
          </StartLink>

          <div className="mt-20 flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-8 text-sm md:flex-row md:items-center">
            <LandingLogo onDark size={36} />
            <nav aria-label="Liên kết chân trang" className="flex gap-6">
              {NAV.map((n) => (
                <a key={n.href} href={n.href} className="transition-colors hover:text-white">{n.label}</a>
              ))}
              <Link href="/login" className="transition-colors hover:text-white">Đăng nhập</Link>
            </nav>
            <p>&copy; {new Date().getFullYear()} StudyForward</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
