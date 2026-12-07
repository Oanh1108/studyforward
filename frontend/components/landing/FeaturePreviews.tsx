import { Bookmark, Check, Mic, Sparkles } from 'lucide-react';

/** Three small illustrations under the feature list. All are examples, labelled as such, not live data. */
export default function FeaturePreviews() {
  return (
    <div className="mt-12 md:mt-16">
      <p className="lp-eyebrow mb-5">Xem trước · ví dụ minh họa</p>
      <div
        role="region"
        aria-label="Minh họa các tính năng, vuốt ngang để xem thêm"
        tabIndex={0}
        className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-6 md:gap-5 md:overflow-visible md:px-0 md:pb-0"
      >
        {/* Vocabulary card */}
        <figure className="flex flex-col rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 w-[84%] shrink-0 snap-center md:w-auto md:shrink md:col-span-2">
          <figcaption className="text-sm font-bold text-[var(--lp-ink2)]">Sổ từ vựng, AI điền sẵn</figcaption>
          <div className="mt-4 flex-1">
            <div className="flex items-baseline gap-3">
              <span className="lp-display text-3xl font-bold">itinerary</span>
              <span className="text-sm text-[var(--lp-ink2)]">/aɪˈtɪnəreri/ · n.</span>
            </div>
            <p className="mt-3 text-lg font-semibold">lịch trình, hành trình</p>
            <p className="mt-2 text-sm italic leading-relaxed text-[var(--lp-ink2)]">“Please check the <span className="lp-mark not-italic">itinerary</span> before you book.”</p>
          </div>
          <div className="mt-5 flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--lp-soft)] px-3 py-1.5"><Sparkles className="h-3.5 w-3.5" aria-hidden /> AI tự điền</span>
            <span className="inline-flex items-center gap-1.5 text-[var(--lp-ink2)]"><Bookmark className="h-3.5 w-3.5" aria-hidden /> Thư mục: Du lịch</span>
          </div>
        </figure>

        {/* Spaced repetition curve */}
        <figure className="flex flex-col rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 w-[84%] shrink-0 snap-center md:w-auto md:shrink md:col-span-2">
          <figcaption className="text-sm font-bold text-[var(--lp-ink2)]">Ôn đúng lúc sắp quên</figcaption>
          <svg viewBox="0 0 260 150" className="mt-3 w-full flex-1" role="img" aria-label="Mức nhớ giảm dần theo thời gian rồi được kéo lên sau mỗi lần ôn, và giảm chậm hơn sau mỗi lần">
            <line x1="26" y1="124" x2="252" y2="124" stroke="var(--lp-line)" strokeWidth="1.5" />
            <line x1="26" y1="14" x2="26" y2="124" stroke="var(--lp-line)" strokeWidth="1.5" />
            <path d="M26 24 C 50 80, 70 108, 110 118 S 200 122, 250 122" fill="none" stroke="var(--lp-ink2)" strokeOpacity=".45" strokeWidth="2" strokeDasharray="5 5" />
            <path d="M26 24 C 42 62, 56 80, 70 86 L 70 30 C 88 62, 104 78, 128 84 L 128 28 C 160 56, 190 66, 250 70" fill="none" stroke="var(--lp-brand)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            {[70, 128].map((x) => (<circle key={x} cx={x} cy={x === 70 ? 30 : 28} r="5" fill="var(--lp-brand)" />))}
            <text x="76" y="22" fontSize="10" fontWeight="700" fill="var(--lp-ink)">ôn lần 1</text>
            <text x="134" y="20" fontSize="10" fontWeight="700" fill="var(--lp-ink)">ôn lần 2</text>
            <text x="30" y="142" fontSize="10" fill="var(--lp-ink2)">thời gian</text>
            <text x="4" y="12" fontSize="10" fill="var(--lp-ink2)">mức nhớ</text>
          </svg>
          <p className="mt-2 text-xs text-[var(--lp-ink2)]">Đường đứt: không ôn. Đường xanh: ôn đúng hạn, quên chậm dần.</p>
        </figure>

        {/* AI conversation */}
        <figure className="flex flex-col rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 w-[84%] shrink-0 snap-center md:w-auto md:shrink md:col-span-2">
          <figcaption className="text-sm font-bold text-[var(--lp-ink2)]">Hội thoại với AI, sửa câu ngay</figcaption>
          <div className="mt-4 flex flex-1 flex-col gap-3 text-[15px]">
            <p className="max-w-[88%] self-start rounded-2xl rounded-bl-md bg-[var(--lp-paper)] px-4 py-2.5">Welcome aboard. Where are you flying to today?</p>
            <p className="max-w-[88%] self-end rounded-2xl rounded-br-md bg-[var(--lp-brand)] px-4 py-2.5 font-medium text-[var(--lp-on-brand)]">I am go to Singapore.</p>
            <p className="max-w-[92%] self-start rounded-2xl rounded-bl-md border border-[var(--lp-line)] px-4 py-2.5 text-sm">
              <span className="font-bold text-[var(--lp-red)] line-through">I am go</span> → <span className="lp-mark font-bold">I am going</span> to Singapore.
            </p>
          </div>
        </figure>

        {/* Speaking practice */}
        <figure className="flex flex-col rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 w-[84%] shrink-0 snap-center md:w-auto md:shrink md:col-span-3">
          <figcaption className="text-sm font-bold text-[var(--lp-ink2)]">Luyện nói, nghe lại chính mình</figcaption>
          <div className="mt-4 flex flex-1 items-center gap-5">
            <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--lp-brand)] text-[var(--lp-on-brand)]">
              <span aria-hidden className="absolute inset-0 rounded-full ring-4 ring-[var(--lp-soft)]" />
              <Mic className="h-7 w-7" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--lp-ink2)]">Câu mẫu: tại quầy sân bay</p>
              <p className="mt-1 text-lg font-semibold">Could I have a window seat, please?</p>
              <p className="mt-3 flex flex-wrap gap-1.5 text-sm font-semibold">
                {['Could', 'I', 'have', 'a', 'window', 'seat'].map((w) => (
                  <span key={w} className="inline-flex items-center gap-1 rounded-md bg-[var(--lp-ok)]/15 px-2 py-0.5 text-[var(--lp-ok)]"><Check className="h-3 w-3" aria-hidden />{w}</span>
                ))}
              </p>
              <p className="mt-2 text-xs text-[var(--lp-ink2)]">Giọng bạn được nhận diện và đối chiếu với câu mẫu.</p>
            </div>
          </div>
        </figure>

        {/* Plan and focus */}
        <figure className="flex flex-col rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 w-[84%] shrink-0 snap-center md:w-auto md:shrink md:col-span-3">
          <figcaption className="text-sm font-bold text-[var(--lp-ink2)]">Lộ trình và đồng hồ tập trung</figcaption>
          <div className="mt-4 flex flex-1 items-center gap-6">
            <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0" role="img" aria-label="Đồng hồ tập trung còn 24 phút 10 giây">
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--lp-line)" strokeWidth="8" />
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--lp-brand)" strokeWidth="8" strokeLinecap="round" strokeDasharray="264" strokeDashoffset="92" transform="rotate(-90 50 50)" />
              <text x="50" y="56" textAnchor="middle" fontSize="18" fontWeight="800" fill="var(--lp-ink)">24:10</text>
            </svg>
            <ul className="min-w-0 flex-1 space-y-2.5 text-[15px] font-semibold">
              {[['Nghe chép 1 đề Part 2', true], ['Ôn 12 từ đến hạn', true], ['Luyện nói chủ đề sân bay', false]].map(([label, done]) => (
                <li key={String(label)} className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      done ? 'border-[var(--lp-brand)] bg-[var(--lp-brand)] text-[var(--lp-on-brand)]' : 'border-[var(--lp-line)]'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" aria-hidden />}
                  </span>
                  <span className={done ? 'text-[var(--lp-ink2)] line-through' : ''}>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </figure>
      </div>
    </div>
  );
}
