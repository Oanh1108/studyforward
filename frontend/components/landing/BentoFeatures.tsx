import { BookOpen, CalendarClock, Headphones, MessageSquare, Mic, Sparkles } from 'lucide-react';

interface BentoFeaturesProps {
  testCount: number;
  clipCount: number;
}

/** Editorial Bento Grid showcasing StudyForward's core features in a calm Warm Cream & Muted Sage palette. */
export default function BentoFeatures({ testCount, clipCount }: BentoFeaturesProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {/* 1. Nghe chép TOEIC (wide) */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 transition-colors hover:border-[var(--lp-ink2)]/40 lg:col-span-2">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-3 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
              <Headphones className="h-3.5 w-3.5 text-[var(--lp-brand)]" aria-hidden /> Nghe chép TOEIC
            </span>
            <span className="text-xs font-semibold tabular-nums text-[var(--lp-ink2)]">
              {testCount} đề · {clipCount} câu
            </span>
          </div>
          <h3 className="lp-display mt-4 text-xl font-bold text-[var(--lp-ink)] sm:text-2xl">
            Đối chiếu từng từ, nghe lại đúng đoạn sai
          </h3>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--lp-ink2)]">
            Luyện Part 1 và Part 2 (2023–2026) hoặc video YouTube. Hệ thống tự tách câu, gạch từ sai và lưu tiến độ để bạn học tiếp bất cứ lúc nào.
          </p>
        </div>

        <div aria-hidden className="mt-5 rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] p-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[var(--lp-ink)]">
            <span>Where</span>
            <span>can</span>
            <span>I</span>
            <span>find</span>
            <span>the</span>
            <span className="text-[var(--lp-red)] line-through decoration-2">quater</span>
            <span className="rounded-md bg-[var(--lp-mark)] px-2 py-0.5 font-bold text-[var(--lp-markink)]">quarterly</span>
            <span>report?</span>
          </div>
        </div>
      </article>

      {/* 2. Sổ từ vựng có AI */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 transition-colors hover:border-[var(--lp-ink2)]/40">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-3 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--lp-brand)]" aria-hidden /> Sổ từ vựng AI
          </span>
          <h3 className="lp-display mt-4 text-xl font-bold text-[var(--lp-ink)]">
            Dán từ mới, AI tự điền đủ
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--lp-ink2)]">
            Nhập danh sách hoặc file Excel. AI tự bổ sung nghĩa tiếng Việt, từ loại, phiên âm IPA và câu ví dụ.
          </p>
        </div>

        <div aria-hidden className="mt-5 rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-bold text-[var(--lp-ink)]">itinerary</span>
            <span className="text-xs font-medium text-[var(--lp-ink2)]">/aɪˈtɪnəreri/</span>
          </div>
          <p className="mt-1 text-xs text-[var(--lp-ink2)]">
            <span className="font-semibold text-[var(--lp-brand)]">n.</span> lịch trình chuyến đi
          </p>
        </div>
      </article>

      {/* 3. Ôn tập ngắt quãng SRS */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 transition-colors hover:border-[var(--lp-ink2)]/40">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-3 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
            <CalendarClock className="h-3.5 w-3.5 text-[var(--lp-brand)]" aria-hidden /> Ôn tập SRS
          </span>
          <h3 className="lp-display mt-4 text-xl font-bold text-[var(--lp-ink)]">
            Nhắc ôn đúng lúc sắp quên
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--lp-ink2)]">
            4 chế độ học (Thẻ, Trắc nghiệm, Gõ, Nghe) cùng 6 trò chơi nhẹ nhàng giúp ghi nhớ lâu dài.
          </p>
        </div>

        <div aria-hidden className="mt-5 flex items-center gap-2">
          {['1 ngày', '3 ngày', '7 ngày', '21 ngày'].map((step, i) => (
            <span
              key={step}
              className={`flex-1 rounded-lg border py-2 text-center text-[11px] font-bold tabular-nums ${
                i === 2
                  ? 'border-[var(--lp-brand)] bg-[var(--lp-soft)] text-[var(--lp-brand)]'
                  : 'border-[var(--lp-line)] bg-[var(--lp-paper)] text-[var(--lp-ink2)]'
              }`}
            >
              {step}
            </span>
          ))}
        </div>
      </article>

      {/* 4. Luyện nói theo tình huống */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 transition-colors hover:border-[var(--lp-ink2)]/40">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-3 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
            <Mic className="h-3.5 w-3.5 text-[var(--lp-brand)]" aria-hidden /> Luyện nói
          </span>
          <h3 className="lp-display mt-4 text-xl font-bold text-[var(--lp-ink)]">
            Nói theo mẫu &amp; nghe lại
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--lp-ink2)]">
            Đọc câu mẫu theo chủ đề A1–C1, xem chấm điểm từng từ và nghe lại bản ghi của chính mình ngay trên trình duyệt.
          </p>
        </div>

        <div aria-hidden className="mt-5 flex items-center justify-between rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] px-3.5 py-2.5">
          <span className="text-xs font-semibold text-[var(--lp-ink)]">&ldquo;Could I have a window seat?&rdquo;</span>
          <span className="rounded-full bg-[var(--lp-mark)] px-2 py-0.5 text-[11px] font-bold text-[var(--lp-markink)]">94%</span>
        </div>
      </article>

      {/* 5. Hội thoại AI & Kế hoạch học tập */}
      <article className="flex flex-col justify-between rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-card)] p-6 transition-colors hover:border-[var(--lp-ink2)]/40">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--lp-soft)] px-3 py-1 text-xs font-semibold text-[var(--lp-ink2)]">
            <MessageSquare className="h-3.5 w-3.5 text-[var(--lp-brand)]" aria-hidden /> Hội thoại AI &amp; Lộ trình
          </span>
          <h3 className="lp-display mt-4 text-xl font-bold text-[var(--lp-ink)]">
            Nhập vai giao tiếp &amp; giữ nhịp học
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--lp-ink2)]">
            Thực hành tình huống sân bay, quán cà phê, công sở cùng AI gợi ý sửa câu, kết hợp lộ trình cá nhân và việc cần làm.
          </p>
        </div>

        <div aria-hidden className="mt-5 flex items-center gap-2.5 rounded-xl border border-[var(--lp-line)] bg-[var(--lp-paper)] px-3.5 py-2.5">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--lp-brand)]" />
          <span className="truncate text-xs font-medium text-[var(--lp-ink2)]">
            &ldquo;Would you like that hot or iced?&rdquo;
          </span>
        </div>
      </article>
    </div>
  );
}
