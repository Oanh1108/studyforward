import Image from 'next/image';

const SHOTS = [
  {
    src: '/screens/dashboard.png',
    alt: 'Trang chủ StudyForward: chuỗi ngày học, mục tiêu hôm nay, danh sách từ đến hạn ôn như itinerary, deadline, quarterly',
    title: 'Trang chủ',
    note: 'Từ đến hạn ôn, mục tiêu trong ngày và chuỗi ngày học.',
  },
  {
    src: '/screens/dictation.png',
    alt: 'Trang chọn đề nghe chép TOEIC: mỗi đề có thanh tiến độ và điểm trung bình',
    title: 'Chọn đề nghe chép',
    note: 'Mỗi đề cho biết bạn đã luyện bao nhiêu mục và điểm trung bình.',
  },
];

/** Screenshots of the real interface. The learner and the words in them are sample data. */
export default function ProductShots() {
  return (
    <section aria-labelledby="shots-title" className="border-t border-[var(--lp-line)] py-24 md:py-32">
      <div className="mx-auto w-full max-w-[1920px] px-5 sm:px-8 lg:px-10">
        <div className="mb-12 max-w-3xl">
          <p className="lp-eyebrow mb-4">Bên trong StudyForward</p>
          <h2 id="shots-title" className="lp-h2">Giao diện thật, gọn và rõ việc cần làm.</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--lp-ink2)]">
            Ảnh chụp từ ứng dụng. Tên người học và danh sách từ trong ảnh là dữ liệu mẫu.
          </p>
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
          {SHOTS.map((s) => (
            <figure key={s.src}>
              <div className="overflow-hidden rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] shadow-sm">
                <div className="flex items-center gap-1.5 border-b border-[var(--lp-line)] px-4 py-3" aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--lp-line)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--lp-line)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--lp-line)]" />
                </div>
                <Image src={s.src} alt={s.alt} width={1440} height={900} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full" />
              </div>
              <figcaption className="mt-4">
                <p className="lp-display text-xl font-bold">{s.title}</p>
                <p className="mt-1 text-base text-[var(--lp-ink2)]">{s.note}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
