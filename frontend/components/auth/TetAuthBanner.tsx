"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { holidayStatusText } from "@/lib/holidayThemes2027";
import { useTetMusicContext } from "@/components/learning/tet/useTetMusic";

/** Dynamic 2027 Holiday ribbon inside AuthShell — reflects whichever holiday theme Admin currently activates. */
export function TetAuthBanner() {
  const ctx = useTetMusicContext();
  const holiday = ctx?.activeHoliday;
  if (!holiday) return null;

  const status = holidayStatusText(holiday, new Date(), ctx?.siteTheme.customGreeting);

  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[var(--brand)]/25 bg-[var(--brand-light)]/50 px-4 py-2.5 shadow-2xs">
      <p className="flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px] font-extrabold text-[var(--brand-text)]">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--brand)]" />
        <span>{holiday.shortName}</span>
        <span aria-hidden="true" className="opacity-50">·</span>
        <span className="font-bold text-[var(--text-secondary)]">{status}</span>
      </p>
      {holiday.id === "tet_2027" ? (
        <img
          src="/tet/goat.svg"
          alt=""
          aria-hidden="true"
          width={34}
          height={34}
          className="pointer-events-none h-8 w-8 shrink-0"
        />
      ) : (
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] text-lg leading-none shadow-2xs">
          {holiday.emoji}
        </span>
      )}
    </div>
  );
}
