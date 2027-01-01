"use client";

import { Lock } from "lucide-react";
import type { GameId } from "@/lib/vocabulary/games";

const COVER_IMAGES: Partial<Record<GameId, string>> = {
  savebobi: "/images/bobi-home/stage-3.jpg",
  vocabtower: "/images/tower-boss/boss-arena.jpg",
  millionaire: "/images/game-covers/millionaire.jpg",
  magicwheel: "/images/game-covers/magicwheel.jpg",
  lightning: "/images/game-covers/lightning.jpg",
  voiceflash: "/images/game-covers/voiceflash.jpg",
  fishshoot: "/images/game-covers/fishshoot.jpg",
  wordrain: "/images/game-covers/wordrain.jpg",
  quiz: "/images/game-covers/quiz.jpg",
  match: "/images/game-covers/match.jpg",
  scramble: "/images/game-covers/scramble.jpg",
  typing10: "/images/game-covers/typing10.jpg",
  listen: "/images/game-covers/listen.jpg",
  multichoice: "/images/game-covers/multichoice.jpg",
  blockblast: "/images/game-covers/blockblast.jpg",
  synonymlantern: "/images/lantern-match/lantern-sky-bg.jpg",
  synonymduel: "/images/game-covers/synonymduel.jpg",
};

export function GameThumbnail({
  id,
  name,
  locked = false,
}: {
  id: GameId;
  name: string;
  locked?: boolean;
}) {
  const imgSrc = COVER_IMAGES[id];

  if (imgSrc) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#240B14]">
        <img
          src={imgSrc}
          alt={name}
          className={`h-full w-full object-cover transition-transform duration-300 ${
            locked ? "grayscale opacity-60" : "group-hover:scale-[1.06]"
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
        {locked && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900/80 text-white shadow-md">
              <Lock className="h-4 w-4" />
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden transition-transform duration-300 ${
        locked ? "grayscale opacity-75" : "group-hover:scale-[1.06]"
      }`}
    >
      <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="lsBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EFE7DD" />
            <stop offset="100%" stopColor="#D6C5B3" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#lsBg)" />
        <rect x="52" y="34" width="216" height="112" rx="16" fill="#2A1D20" stroke="#D97706" strokeOpacity="0.4" strokeWidth="2" />
        <rect x="76" y="54" width="168" height="54" rx="8" fill="#F9F2E7" />
        <rect x="76" y="54" width="168" height="14" rx="4" fill="#9F1239" />
        <circle cx="116" cy="86" r="12" fill="#2A1D20" stroke="#D97706" strokeWidth="2" />
        <circle cx="204" cy="86" r="12" fill="#2A1D20" stroke="#D97706" strokeWidth="2" />
        <rect x="136" y="80" width="48" height="12" rx="3" fill="#1D1416" />
        <rect x="122" y="118" width="76" height="16" rx="8" fill="#9F1239" />
      </svg>

      {locked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-[1px]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900/80 text-white shadow-md">
            <Lock className="h-4 w-4" />
          </span>
        </div>
      )}
    </div>
  );
}
