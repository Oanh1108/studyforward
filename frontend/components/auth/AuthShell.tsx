"use client";

import React from "react";
import { StudyForwardLogo } from "@/components/StudyForwardLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TetAuthBanner } from "./TetAuthBanner";

interface AuthShellProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  footerLink?: React.ReactNode;
  children: React.ReactNode;
}

/** Unified 100dvh viewport-fitting shell (620px spacious card) for Login, Register, Forgot & Reset Password. */
export function AuthShell({
  icon,
  title,
  subtitle,
  footerLink,
  children,
}: AuthShellProps) {
  return (
    <div className={`lp-auth relative z-10 flex min-h-dvh flex-col justify-between px-4 py-3 sm:px-8 sm:py-4 text-[var(--text-primary)] transition-colors`}>
      {/* Top Bar */}
      <header className="flex w-full items-center justify-between">
        <StudyForwardLogo size="md" />
        <ThemeToggle />
      </header>

      {/* Spacious Centered Auth Card */}
      <main className="mx-auto my-2 w-full max-w-[620px]">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]/95 p-6 sm:px-9 sm:py-7 shadow-[0_20px_50px_color-mix(in_srgb,var(--text-primary)_10%,transparent)] backdrop-blur-md">
          <TetAuthBanner />

          <div className="mb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                {icon}
              </div>
              <h1 className="text-2xl sm:text-[28px] font-black tracking-tight text-[var(--text-primary)] leading-tight">
                {title}
              </h1>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
          </div>

          {children}

          {footerLink && (
            <div className="mt-5 border-t border-[var(--border)] pt-4 text-center text-sm text-[var(--text-secondary)]">
              {footerLink}
            </div>
          )}
        </div>
      </main>

      {/* Always-visible compact footer */}
      <footer className="text-center text-xs text-[var(--text-muted)]">
        © {new Date().getFullYear()} StudyForward · Học tiếng Anh tự định hướng.
      </footer>
    </div>
  );
}
