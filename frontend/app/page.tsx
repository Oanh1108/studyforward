import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ChevronDown } from 'lucide-react';
import { siteUrl } from '@/lib/siteUrl';
import { contactEmail } from '@/lib/siteConfig';
import { TOEIC_TESTS } from '@/lib/dictation/toeic';
import { landingFontClasses } from '@/components/landing/fonts';
import LandingHeader from '@/components/landing/LandingHeader';
import AuthRedirect from '@/components/landing/AuthRedirect';
import HeroSheet from '@/components/landing/HeroSheet';
import WordRail from '@/components/landing/WordRail';
import DictationDemo from '@/components/landing/DictationDemo';
import FeatureRing from '@/components/landing/FeatureRing';
import ProductShots from '@/components/landing/ProductShots';
import CountStat from '@/components/landing/CountStat';
import Testimonials from '@/components/landing/Testimonials';
import { DailyHeroSlogan, TetBentoGallery, TetHeroBadge, TetMarqueeRibbon, TetScrollProgress } from '@/components/landing/TetLandingShowcase';
import { tetSeason } from '@/lib/tet';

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
  const isTet = Boolean(tetSeason(new Date()));
  return (
    <div className={`lp ${isTet ? 'lp-tet' : ''} ${landingFontClasses} min-h-screen`}>
      {isTet && <TetScrollProgress />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <AuthRedirect />
      <LandingHeader />

      <main>
        {/* HERO */}
        <div className="relative isolate">
        <div aria-hidden className="lp-mesh absolute inset-0 -z-10" />
        <section className="mx-auto grid w-full max-w-[1920px] items-center gap-14 px-5 pb-10 pt-28 sm:px-8 md:pt-32 lg:grid-cols-2 lg:gap-10 lg:px-10 lg:pb-12">
          <div>
            {isTet ? (
              <TetHeroBadge />
            ) : (
              <p className="lp-shine mb-7 inline-block text-sm font-semibold">Nghe chép TOEIC · Ôn tập SRS · Luyện nói với AI</p>
            )}

            <DailyHeroSlogan />

            <div className="mt-7 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <a href="#demo" className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-6 py-3.5 text-base font-bold text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-mark)] hover:text-[var(--lp-markink)]">
                Thử nghe chép ngay <ArrowDown className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </div>

          {/* on wide screens the worksheet is scaled up so it fills the space beside the headline */}
          <div className="relative lg:pl-4 min-[1300px]:[zoom:1.15] min-[1500px]:[zoom:1.3] min-[1800px]:[zoom:1.5]">
            <HeroSheet />
          </div>
        </section>
        </div>

        {/* TRY IT */}
        {isTet && <TetMarqueeRibbon />}
        {isTet && <TetBentoGallery />}
        <section id="demo" className="mx-auto w-full max-w-[1920px] px-5 py-8 sm:px-8 md:py-10 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
            <div>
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

        {/* WORD RAIL */}
        <WordRail />

        <ProductShots />

        {/* METHOD */}
        <section id="how" className="mx-auto w-full max-w-[1920px] px-5 py-8 sm:px-8 md:py-10 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="lp-h2">Mỗi ngày 15 phút, ba việc nhỏ.</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-[var(--lp-ink2)]">
                Một vòng học đủ gọn để duy trì, và đủ rõ để bạn thấy mình nghe được nhiều hơn mỗi tuần.
              </p>
            </div>
            <ol className="divide-y divide-[var(--lp-line)] border-y border-[var(--lp-line)]">
              {METHOD.map((m) => (
                <li key={m.n} className="grid grid-cols-[3.25rem_1fr] gap-4 py-5 sm:grid-cols-[5.5rem_1fr] sm:gap-8 sm:py-7">
                  <span className="lp-display text-3xl font-extrabold tabular-nums text-[var(--lp-brand)] sm:text-5xl">{m.n}</span>
                  <div>
                    <h3 className="lp-display text-2xl font-bold sm:text-3xl">{m.title}</h3>
                    <p className="mt-2 max-w-lg text-base leading-relaxed text-[var(--lp-ink2)] sm:text-lg">{m.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="overflow-hidden py-8 md:py-10">
          <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
            <h2 className="lp-h2 mb-6 text-center">Một nơi, sáu cách học.</h2>
            <FeatureRing features={FEATURES} />
          </div>
        </section>

        {/* NUMBERS */}
        <section className="bg-[var(--lp-band)] py-10 md:py-14">
          <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
            <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4 md:gap-x-10">
              {STATS.map((s) => (
                <CountStat key={s.label} value={s.value} label={s.label} note={s.note} />
              ))}
            </div>
          </div>
        </section>

        <Testimonials />

        {/* FAQ */}
        <section id="faq" className="mx-auto w-full max-w-[1920px] px-5 py-8 sm:px-8 md:py-10 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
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

      {/* FOOTER */}
      <footer className="bg-[var(--lp-band)] text-slate-300">
        <div className="mx-auto w-full max-w-[1920px] px-5 py-6 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-3 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
            <p>&copy; {new Date().getFullYear()} StudyForward</p>
            <nav aria-label="Pháp lý" className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/privacy" className="transition-colors hover:text-white">Chính sách bảo mật</Link>
              <Link href="/terms" className="transition-colors hover:text-white">Điều khoản</Link>
              {contactEmail && <a href={`mailto:${contactEmail}`} className="transition-colors hover:text-white">Liên hệ</a>}
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
