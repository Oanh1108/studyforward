import { TESTIMONIALS } from '@/lib/landing/testimonials';

/** Learner quotes. Renders nothing until real ones are added to lib/landing/testimonials.ts. */
export default function Testimonials() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section aria-labelledby="voices-title" className="py-8 md:py-10">
      <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
        <h2 id="voices-title" className="lp-h2 mb-12 max-w-3xl">Từ những người đang học mỗi ngày.</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name + t.quote} className="rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-7">
              <blockquote className="text-lg leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="font-bold">{t.name}</span>
                {t.detail && <span className="text-[var(--lp-ink2)]"> · {t.detail}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
