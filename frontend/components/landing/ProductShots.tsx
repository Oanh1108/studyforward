import Image from 'next/image';
import { BarChart3, CalendarCheck, Flame, ListChecks } from 'lucide-react';

const SHOTS = [
  {
    name: 'dashboard',
    path: 'studyforward/dashboard',
    alt: 'Trang chủ StudyForward: chuỗi ngày học, mục tiêu hôm nay, danh sách từ đến hạn ôn như itinerary, deadline, quarterly',
    step: '01',
    title: 'Mở ra là biết hôm nay học gì',
    points: [
      { icon: Flame, text: 'Chuỗi ngày học' },
      { icon: CalendarCheck, text: 'Từ đến hạn ôn' },
    ],
  },
  {
    name: 'dictation',
    path: 'studyforward/dictation',
    alt: 'Trang chọn đề nghe chép TOEIC: mỗi đề có thanh tiến độ và điểm trung bình',
    step: '02',
    title: 'Chọn đề, thấy ngay mình đang ở đâu',
    points: [
      { icon: ListChecks, text: 'Tiến độ từng đề' },
      { icon: BarChart3, text: 'Điểm trung bình' },
    ],
  },
];

/**
 * Screenshots of the real interface (sample data) inside a browser frame. Each exists in a light and a dark
 * version; the one matching the visitor's theme is shown and the other stays display:none (never downloaded).
 */
export default function ProductShots() {
  return (
    <section aria-labelledby="shots-title" className="relative isolate py-8 md:py-10">
      <div aria-hidden className="lp-mesh absolute inset-0 -z-10" />
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mb-10 md:mb-12">
          <p className="lp-eyebrow mb-2">Giao diện thực tế</p>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
            <h2 id="shots-title" className="lp-h2">Gọn gàng, rõ việc cần làm mỗi ngày.</h2>
            <p className="max-w-md text-base leading-relaxed text-[var(--lp-ink2)]">
              Ảnh chụp trực tiếp từ ứng dụng StudyForward (dữ liệu minh họa).
            </p>
          </div>
        </div>
        <div
          role="region"
          aria-label="Ảnh chụp ứng dụng, vuốt ngang để xem thêm"
          tabIndex={0}
          className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-10 lg:overflow-visible lg:px-0 lg:pb-0"
        >
          {SHOTS.map((s) => (
            <figure key={s.name} className={`w-[90%] shrink-0 snap-center lg:w-auto lg:shrink`}>
              <div className="overflow-hidden rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] shadow-[0_24px_60px_-28px_rgba(14,26,69,0.45)]">
                <div className="flex items-center gap-3 border-b border-[var(--lp-line)] bg-[var(--lp-paper)] px-4 py-2.5" aria-hidden>
                  <span className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                  </span>
                  <span className="mx-auto w-full max-w-[16rem] truncate rounded-md bg-[var(--lp-card)] px-3 py-1 text-center text-xs font-semibold text-[var(--lp-ink2)]">
                    {s.path}
                  </span>
                  <span className="w-9" />
                </div>
                <Image src={`/screens/${s.name}-light.png`} alt={s.alt} width={960} height={700} sizes="(min-width: 1024px) 50vw, 90vw" className="h-auto w-full dark:hidden" />
                <Image src={`/screens/${s.name}-dark.png`} alt={s.alt} width={960} height={700} sizes="(min-width: 1024px) 50vw, 90vw" className="hidden h-auto w-full dark:block" />
              </div>
              <figcaption className="mt-6 flex gap-4">
                <span aria-hidden className="lp-display text-4xl font-extrabold leading-none text-[var(--lp-mark)]">{s.step}</span>
                <div>
                  <p className="lp-display text-xl font-bold">{s.title}</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {s.points.map((p) => (
                      <li key={p.text} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lp-line)] bg-[var(--lp-card)] px-3 py-1.5 text-sm font-semibold text-[var(--lp-ink2)]">
                        <p.icon className="h-4 w-4 text-[var(--lp-brand)]" aria-hidden /> {p.text}
                      </li>
                    ))}
                  </ul>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
