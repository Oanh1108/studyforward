import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ChevronDown } from 'lucide-react';
import { siteUrl } from '@/lib/siteUrl';
import { contactEmail } from '@/lib/siteConfig';
import { TOEIC_TESTS } from '@/lib/dictation/toeic';
import { landingFontClasses } from '@/components/landing/fonts';
import LandingHeader from '@/components/landing/LandingHeader';
import AuthRedirect from '@/components/landing/AuthRedirect';
import StartLink from '@/components/landing/StartLink';
import HeroSheet from '@/components/landing/HeroSheet';
import DictationDemo from '@/components/landing/DictationDemo';
import BentoFeatures from '@/components/landing/BentoFeatures';
import ProductShots from '@/components/landing/ProductShots';
import Testimonials from '@/components/landing/Testimonials';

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

// Real figures, computed from the data the app ships with.
const TEST_COUNT = TOEIC_TESTS.length;
const CLIP_COUNT = TOEIC_TESTS.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.segments.length, 0), 0);

const STATS = [
  { value: `${TEST_COUNT}`, label: 'đề TOEIC nghe chép', note: 'Part 1 và Part 2, 2023–2026' },
  { value: `${CLIP_COUNT}`, label: 'đoạn nghe chép', note: 'cắt sẵn theo câu, nghe lại tùy ý' },
  { value: '4', label: 'chế độ học từ', note: 'thẻ, trắc nghiệm, gõ, nghe' },
  { value: '6', label: 'trò chơi ôn từ', note: 'ghép cặp, xếp chữ, nổ khối…' },
];

const METHOD = [
  { n: '01', title: 'Nghe', text: 'Mở một đề TOEIC và nghe từng câu. Nghe lại bao nhiêu lần tùy ý, chỉnh tốc độ chậm hay nhanh tùy bạn.' },
  { n: '02', title: 'Chép', text: 'Gõ lại đúng những gì nghe được. Hệ thống gạch từ sai, hiện từ đúng và chấm điểm từng câu.' },
  { n: '03', title: 'Nhớ', text: 'Lưu từ mới vào sổ có AI điền nghĩa và ví dụ. Thuật toán SRS nhắc bạn ôn đúng lúc sắp quên.' },
];

const FAQS = [
  { q: 'StudyForward có miễn phí không?', a: 'Hiện tại StudyForward cung cấp miễn phí các tính năng cốt lõi như tạo sổ từ vựng, học qua flashcard và ôn tập ngắt quãng (SRS).' },
  { q: 'Nghe chép TOEIC hoạt động thế nào?', a: 'Bạn nghe từng câu trong đề, gõ lại những gì nghe được, rồi hệ thống đối chiếu với đáp án và chỉ ra từng từ đúng hoặc sai để bạn nghe lại.' },
  { q: 'Làm sao để AI bổ sung từ vựng tự động?', a: 'Khi bạn dán một danh sách từ (hoặc nhập file Excel), chỉ cần chọn dùng AI để dịch và điền tự động. Hệ thống sẽ tìm nghĩa tiếng Việt, phiên âm và ví dụ phù hợp.' },
  { q: 'Hệ thống gợi ý ôn tập (SRS) hoạt động thế nào?', a: 'Mỗi khi học hoặc ôn một từ, bạn tự đánh giá mức độ nhớ (Dễ, Tốt, Khó, Cần học lại). Thuật toán sẽ đưa từ đó vào danh sách đến hạn ôn sau một khoảng thời gian phù hợp.' },
  { q: 'Tôi có thể dùng trên điện thoại không?', a: 'Có. Giao diện responsive và hiển thị tốt trên thiết bị di động, bạn có thể ôn từ vựng mọi lúc ngay trên trình duyệt.' },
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

export default function LandingPage() {
  return (
    <div className={`lp ${landingFontClasses} min-h-dvh`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <AuthRedirect />
      <LandingHeader />

      <main>
        {/* HERO */}
        <section className="relative isolate border-b border-[var(--lp-line)]">
          <div aria-hidden className="lp-mesh absolute inset-0 -z-10" />
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-14 pt-28 sm:px-8 md:pb-20 md:pt-32 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--lp-line)] bg-[var(--lp-card)] px-3.5 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
                Nghe chép TOEIC · Ôn tập SRS · Luyện nói với AI
              </p>

              <h1 className="lp-display text-[clamp(2.25rem,3.6vw,3.5rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--lp-ink)]">
                Nghe từng câu. Chép từng từ. Nhớ lâu hơn.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--lp-ink2)] sm:text-lg">
                Học tiếng Anh bằng cách nghe từng câu TOEIC, gõ lại để thấy mình sai ở đâu, rồi lưu từ mới vào sổ có AI điền nghĩa và ôn đúng lúc sắp quên.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <StartLink
                  source="hero"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-brand)] px-6 py-3.5 text-sm font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)] sm:text-base"
                >
                  Bắt đầu học miễn phí <ArrowRight className="h-4 w-4" aria-hidden />
                </StartLink>
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--lp-line)] bg-[var(--lp-card)] px-6 py-3.5 text-sm font-semibold text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-soft)] sm:text-base"
                >
                  Thử nghe chép ngay <ArrowDown className="h-4 w-4 text-[var(--lp-ink2)]" aria-hidden />
                </a>
              </div>

              <p className="mt-7 text-xs font-semibold tracking-wide text-[var(--lp-ink2)]">
                {TEST_COUNT} đề TOEIC (2023–2026) · {CLIP_COUNT} đoạn nghe chép · Miễn phí các tính năng cốt lõi
              </p>
            </div>

            <div className="relative">
              <HeroSheet />
            </div>
          </div>
        </section>

        {/* INTERACTIVE DEMO */}
        <section id="demo" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 md:py-20">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="lp-eyebrow mb-2">Trải nghiệm trực tiếp</p>
            <h2 className="lp-h2">Nghe một câu. Gõ lại. Xem mình sai ở đâu.</h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--lp-ink2)]">
              Đây chính là cách bạn luyện mỗi ngày trong StudyForward, thu nhỏ vào một câu ngay trên trình duyệt.
            </p>
          </div>
          <div className="mx-auto max-w-4xl rounded-3xl border border-[var(--lp-line)] bg-[var(--lp-soft)] p-3 sm:p-5">
            <DictationDemo />
          </div>
        </section>

        {/* BENTO FEATURES */}
        <section id="features" className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 md:py-16">
          <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="lp-eyebrow mb-2">Hệ thống học tập</p>
              <h2 className="lp-h2">Một nơi gọn gàng cho cả nghe, từ vựng và nói.</h2>
            </div>
            <p className="max-w-md text-base leading-relaxed text-[var(--lp-ink2)]">
              Mọi công cụ được nối liền với nhau để từ bạn nghe hôm nay trở thành vốn từ bạn dùng được ngày mai.
            </p>
          </div>
          <BentoFeatures testCount={TEST_COUNT} clipCount={CLIP_COUNT} />
        </section>

        {/* PRODUCT SCREENSHOTS */}
        <ProductShots />

        {/* 3-STEP METHOD & NUMBERS */}
        <section id="how" className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 md:py-20">
          <div className="mb-10 max-w-xl">
            <p className="lp-eyebrow mb-2">Lộ trình 3 bước</p>
            <h2 className="lp-h2">Mỗi ngày 15 phút, ba việc nhỏ.</h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--lp-ink2)]">
              Một vòng học đủ gọn để duy trì lâu dài, và đủ rõ để bạn thấy mình nghe được nhiều hơn mỗi tuần.
            </p>
          </div>

          <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {METHOD.map((m) => (
              <li key={m.n} className="rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6">
                <span className="lp-display text-sm font-extrabold tabular-nums text-[var(--lp-brand)]">{m.n}</span>
                <h3 className="lp-display mt-3 text-xl font-bold text-[var(--lp-ink)]">{m.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--lp-ink2)]">{m.text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 grid grid-cols-2 gap-6 border-y border-[var(--lp-line)] py-8 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label}>
                <div className="lp-display text-3xl font-extrabold tabular-nums text-[var(--lp-ink)] sm:text-4xl">{s.value}</div>
                <div className="mt-1 text-sm font-bold text-[var(--lp-ink)]">{s.label}</div>
                <div className="mt-0.5 text-xs text-[var(--lp-ink2)]">{s.note}</div>
              </div>
            ))}
          </div>
        </section>

        <Testimonials />

        {/* FAQ */}
        <section id="faq" className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 md:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div>
              <p className="lp-eyebrow mb-2">Hỏi đáp</p>
              <h2 className="lp-h2">Những điều bạn hay hỏi.</h2>
            </div>
            <div className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 text-base font-bold text-[var(--lp-ink)] sm:text-lg [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-[var(--lp-ink2)] transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="max-w-2xl pb-5 text-sm leading-relaxed text-[var(--lp-ink2)] sm:text-base">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pb-16 pt-4 sm:px-8 md:pb-20">
          <div className="rounded-3xl border border-[var(--lp-line)] bg-[var(--lp-soft)] px-6 py-10 text-center sm:px-12 sm:py-14">
            <h2 className="lp-h2 mx-auto max-w-xl">Bắt đầu 15 phút nghe chép mỗi ngày.</h2>
            <p className="mx-auto mt-3 max-w-md text-base text-[var(--lp-ink2)]">
              Tạo tài khoản miễn phí để lưu tiến độ, xây sổ từ vựng cá nhân và giữ nhịp ôn tập SRS.
            </p>
            <div className="mt-7 flex justify-center">
              <StartLink
                source="footer_cta"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-brand)] px-7 py-3.5 text-base font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)]"
              >
                Tạo tài khoản miễn phí <ArrowRight className="h-4 w-4" aria-hidden />
              </StartLink>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[var(--lp-line)] bg-[var(--lp-paper)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-7 text-sm text-[var(--lp-ink2)] sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>&copy; {new Date().getFullYear()} StudyForward</p>
          <nav aria-label="Pháp lý" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/privacy" className="transition-colors hover:text-[var(--lp-ink)]">Chính sách bảo mật</Link>
            <Link href="/terms" className="transition-colors hover:text-[var(--lp-ink)]">Điều khoản</Link>
            {contactEmail && <a href={`mailto:${contactEmail}`} className="transition-colors hover:text-[var(--lp-ink)]">Liên hệ</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
