'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from '@/lib/ThemeProvider';
import LandingLogo from './LandingLogo';
import StartLink from './StartLink';

const NAV = [
  { href: '#demo', label: 'Thử ngay' },
  { href: '#features', label: 'Tính năng' },
  { href: '#how', label: 'Cách học' },
  { href: '#faq', label: 'Hỏi đáp' },
];

export default function LandingHeader() {
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  // Theme is only known on the client; render the toggle after mount to avoid a hydration mismatch.
  useEffect(() => setMounted(true), []);

  const themeButton = mounted && (
    <button
      onClick={toggleTheme}
      aria-label="Chuyển đổi giao diện sáng tối"
      className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--lp-ink2)] transition-colors hover:bg-[var(--lp-card)] hover:text-[var(--lp-ink)]"
    >
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled ? 'border-b border-[var(--lp-line)] bg-[var(--lp-paper)]/70 backdrop-blur-xl dark:bg-[var(--lp-paper)]/50' : 'border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <LandingLogo />

        <nav aria-label="Điều hướng chính" className="hidden items-center gap-8 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="text-sm font-semibold text-[var(--lp-ink2)] transition-colors hover:text-[var(--lp-ink)]">
              {n.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {themeButton}
          <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-card)]">
            Đăng nhập
          </Link>
          <StartLink source="header" className="rounded-full bg-[var(--lp-brand)] px-5 py-2.5 text-sm font-bold text-[var(--lp-on-brand)] transition-colors hover:bg-[var(--lp-brand-hover)]">
            Bắt đầu học
          </StartLink>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          {themeButton}
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={open}
            aria-controls="lp-mobile-menu"
            className="flex h-10 w-10 items-center justify-center rounded-full"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="lp-mobile-menu" className="absolute left-0 top-full w-full border-b border-[var(--lp-line)] bg-[var(--lp-paper)] shadow-lg md:hidden">
          <div className="flex flex-col gap-1 px-5 py-4">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-semibold">
                {n.label}
              </a>
            ))}
            <div className="mt-3 flex flex-col gap-2.5">
              <Link href="/login" className="rounded-full border border-[var(--lp-line)] py-3 text-center font-bold">Đăng nhập</Link>
              <StartLink source="header_mobile" className="inline-flex items-center justify-center rounded-full bg-[var(--lp-brand)] px-7 py-3.5 text-base font-bold text-[var(--lp-on-brand)]">
                Bắt đầu học
              </StartLink>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
