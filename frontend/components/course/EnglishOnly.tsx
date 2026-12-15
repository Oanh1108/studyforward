"use client";

import type { ReactNode } from 'react';
import { Sprout } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo } from '@/lib/languages';

/** Ready-made material that exists in English only. Another course shows where it will appear instead. */
export function EnglishOnly({ what, children }: { what: string; children: ReactNode }) {
  const { currentLanguage } = useAuth();
  if (currentLanguage === 'en') return <>{children}</>;
  return (
    <div role="status" className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] p-8 text-center">
      <Sprout className="h-8 w-8 text-[var(--brand-text)]" aria-hidden />
      <p className="text-base font-extrabold text-[var(--text-primary)]">Khóa {getLanguageInfo(currentLanguage).name} chưa có {what}</p>
      <p className="max-w-md text-sm text-[var(--text-secondary)]">Nội dung của khóa này sẽ được thêm dần. Bạn vẫn có thể luyện bằng từ vựng, luyện nói và giao tiếp với AI.</p>
    </div>
  );
}
