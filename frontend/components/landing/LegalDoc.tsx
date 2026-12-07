import Link from 'next/link';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { landingFontClasses } from './fonts';
import LandingLogo from './LandingLogo';
import { contactEmail, LEGAL_UPDATED } from '@/lib/siteConfig';

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalHighlight {
  icon: LucideIcon;
  title: string;
  text: string;
}

/** Shared frame for the privacy policy and terms pages: summary strip, sticky contents, numbered cards. */
export default function LegalDoc({
  title,
  intro,
  sections,
  highlights,
  current,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
  highlights?: LegalHighlight[];
  current: 'privacy' | 'terms';
}) {
  const toc = [...sections.map((s) => s.title), 'Liên hệ'];
  const other = current === 'privacy' ? { href: '/terms', label: 'Điều khoản sử dụng' } : { href: '/privacy', label: 'Chính sách bảo mật' };

  return (
    <div className={`lp ${landingFontClasses} min-h-screen`}>
      <header className="sticky top-0 z-40 border-b border-[var(--lp-line)] bg-[var(--lp-paper)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] w-full max-w-[1920px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <LandingLogo />
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-[var(--lp-line)] px-4 py-2 text-sm font-semibold text-[var(--lp-ink2)] transition-colors hover:text-[var(--lp-ink)]">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Về trang chủ
          </Link>
        </div>
      </header>

      <div className="relative isolate border-b border-[var(--lp-line)]">
        <div aria-hidden className="lp-mesh absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-[1920px] px-5 py-14 sm:px-8 lg:px-10 md:py-20">
          <p className="lp-eyebrow mb-4">Cập nhật lần cuối: {LEGAL_UPDATED}</p>
          <h1 className="lp-h2 !text-[clamp(2.4rem,5vw,4rem)]">{title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--lp-ink2)]">{intro}</p>

          {highlights && (
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {highlights.map((h) => (
                <li key={h.title} className="rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--lp-soft)] text-[var(--lp-brand)]">
                    <h.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <p className="lp-display mt-4 text-lg font-bold">{h.title}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-[var(--lp-ink2)]">{h.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[1920px] gap-12 px-5 py-12 sm:px-8 lg:px-10 md:py-16 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Mục lục" className="hidden lg:block">
          <div className="sticky top-28">
            <p className="lp-eyebrow mb-4">Nội dung</p>
            <ol className="space-y-1 border-l border-[var(--lp-line)]">
              {toc.map((t, i) => (
                <li key={t}>
                  <a
                    href={`#sec-${i}`}
                    className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm font-semibold text-[var(--lp-ink2)] transition-colors hover:border-[var(--lp-brand)] hover:text-[var(--lp-ink)]"
                  >
                    {i + 1}. {t}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <main className="min-w-0 space-y-5">
          {sections.map((s, i) => (
            <section key={s.title} id={`sec-${i}`} aria-labelledby={`h-${i}`} className="scroll-mt-28 rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 md:p-8">
              <div className="flex items-center gap-4">
                <span aria-hidden className="lp-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--lp-brand)] text-sm font-bold text-[var(--lp-on-brand)]">{i + 1}</span>
                <h2 id={`h-${i}`} className="lp-display text-xl font-bold md:text-2xl">{s.title}</h2>
              </div>
              {s.paragraphs?.map((p) => (
                <p key={p} className="mt-4 text-base leading-relaxed text-[var(--lp-ink2)]">{p}</p>
              ))}
              {s.bullets && (
                <ul className="mt-4 space-y-3 text-base leading-relaxed text-[var(--lp-ink2)]">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex gap-3">
                      <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lp-brand)]" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section id={`sec-${sections.length}`} aria-labelledby="h-contact" className="scroll-mt-28 rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-soft)] p-6 md:p-8">
            <div className="flex items-center gap-4">
              <span aria-hidden className="lp-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--lp-brand)] text-sm font-bold text-[var(--lp-on-brand)]">{sections.length + 1}</span>
              <h2 id="h-contact" className="lp-display text-xl font-bold md:text-2xl">Liên hệ</h2>
            </div>
            <p className="mt-4 text-base leading-relaxed text-[var(--lp-ink)]">
              {contactEmail ? (
                <>Mọi câu hỏi hoặc yêu cầu liên quan đến tài liệu này, hãy gửi tới{' '}
                  <a href={`mailto:${contactEmail}`} className="font-bold text-[var(--lp-brand)] underline underline-offset-4">{contactEmail}</a>.</>
              ) : (
                <>Mọi câu hỏi hoặc yêu cầu liên quan đến tài liệu này, hãy liên hệ chủ sở hữu dịch vụ qua kênh được công bố trên trang chủ.</>
              )}
            </p>
          </section>

          <Link href={other.href} className="group flex items-center justify-between rounded-2xl border border-[var(--lp-line)] px-6 py-5 font-bold transition-colors hover:border-[var(--lp-brand)]">
            <span><span className="block text-xs font-bold uppercase tracking-wider text-[var(--lp-ink2)]">Đọc tiếp</span>{other.label}</span>
            <span aria-hidden className="text-xl transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </main>
      </div>
    </div>
  );
}
