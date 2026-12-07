'use client';

import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, ToastType } from '@/lib/toastStore';

const TOAST_STYLES: Record<
  ToastType,
  {
    stripe: string;
    iconBg: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  success: {
    stripe: 'bg-emerald-500',
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    icon: CheckCircle2,
  },
  error: {
    stripe: 'bg-rose-500',
    iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    icon: AlertCircle,
  },
  warning: {
    stripe: 'bg-amber-500',
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    icon: AlertTriangle,
  },
  info: {
    stripe: 'bg-blue-500',
    iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[80px] right-4 left-4 md:left-auto md:bottom-5 md:right-5 z-[10000] flex flex-col gap-2.5 pointer-events-none md:w-96"
    >
      {toasts.map((t) => {
        const style = TOAST_STYLES[t.type] ?? TOAST_STYLES.info;
        const Icon = style.icon;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto relative overflow-hidden bg-[var(--bg-card)] border border-[var(--border)] shadow-xl rounded-2xl px-3.5 py-3 pl-4 flex items-center gap-3 animate-slide-up transition-all"
          >
            <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-1 ${style.stripe}`} />

            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg}`}>
              <Icon className="w-4 h-4" />
            </span>

            <div className="flex-1 text-xs sm:text-sm font-semibold text-[var(--text-primary)] leading-snug">
              {t.message}
            </div>

            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
