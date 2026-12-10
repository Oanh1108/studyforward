"use client";

import React from 'react';
import Link from 'next/link';

export function EarnView() {
  return (
    <div className="w-full max-w-3xl space-y-4">
      <div className="p-4 sm:p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/80 border border-[var(--border)] shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎓</span>
          <h3 className="font-black text-base sm:text-lg">Khu Vườn Tri Thức - Ôn Bài Tích Sao ⭐</h3>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Bạn cần thêm sao để mua đất mở rộng nông trại hay giống cây quý hiếm? Hãy ôn luyện từ vựng! Càng chăm chỉ học, nông trại của bạn càng trù phú phát đạt.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {/* Dictation Listening */}
        <Link
          href="/vocabulary/review?mode=game"
          className="p-4 rounded-3xl border border-purple-500/30 bg-purple-50/50 dark:bg-purple-950/20 hover:border-purple-500 hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-3xl p-2 rounded-2xl bg-white/80 dark:bg-zinc-800 shadow-xs">🎧</span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                +100 ⭐ / từ đúng
              </span>
            </div>
            <div className="font-black text-sm sm:text-base group-hover:text-purple-600 transition-colors">
              Luyện Nghe Từ Vựng (Dictation)
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Nghe phát âm chuẩn, gõ lại từ vựng đúng chính tả để nhận combo sao thưởng cực lớn.
            </p>
          </div>
          <div className="text-xs font-black text-purple-600 dark:text-purple-400 flex items-center gap-1">
            <span>Chơi ngay</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </Link>

        {/* Leitner Spaced Review */}
        <Link
          href="/vocabulary/review?mode=leitner"
          className="p-4 rounded-3xl border border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-500 hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-3xl p-2 rounded-2xl bg-white/80 dark:bg-zinc-800 shadow-xs">⏱️</span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                +50 ⭐ / từ nhớ
              </span>
            </div>
            <div className="font-black text-sm sm:text-base group-hover:text-blue-600 transition-colors">
              Ôn Tập Thẻ Leitner (Spaced Repetition)
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Lật thẻ flashcard theo chu kỳ tối ưu 1 - 3 - 7 - 14 ngày giúp nhớ từ vựng vĩnh viễn.
            </p>
          </div>
          <div className="text-xs font-black text-blue-600 dark:text-blue-400 flex items-center gap-1">
            <span>Vào phòng ôn</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </Link>

        {/* Match Game */}
        <Link
          href="/vocabulary/review?mode=game"
          className="p-4 rounded-3xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-3xl p-2 rounded-2xl bg-white/80 dark:bg-zinc-800 shadow-xs">🧩</span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                +100 ⭐ / vòng
              </span>
            </div>
            <div className="font-black text-sm sm:text-base group-hover:text-emerald-600 transition-colors">
              Ghép Cặp Thẻ Từ Vựng
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Nhanh tay lật và ghép cặp từ tiếng Anh với nghĩa tiếng Việt để nhận sao thưởng.
            </p>
          </div>
          <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <span>Chơi ngay</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </Link>

        {/* Scramble Words */}
        <Link
          href="/vocabulary"
          className="p-4 rounded-3xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 hover:border-amber-500 hover:shadow-md transition-all flex flex-col justify-between gap-3 group"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-3xl p-2 rounded-2xl bg-white/80 dark:bg-zinc-800 shadow-xs">📚</span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                Kho từ vựng
              </span>
            </div>
            <div className="font-black text-sm sm:text-base group-hover:text-amber-600 transition-colors">
              Kho Từ Vựng Cá Nhân
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Thêm các từ vựng bạn muốn học, tạo thư mục và theo dõi tiến độ ghi nhớ.
            </p>
          </div>
          <div className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1">
            <span>Về kho từ vựng</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </Link>
      </div>
    </div>
  );
}
