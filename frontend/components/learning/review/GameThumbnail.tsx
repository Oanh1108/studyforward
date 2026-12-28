"use client";

import { Lock } from "lucide-react";
import type { GameId } from "@/lib/vocabulary/games";

export function GameThumbnail({
  id,
  name,
  locked = false,
}: {
  id: GameId;
  name: string;
  locked?: boolean;
}) {
  // Keep the 2 user-approved full illustrations untouched
  if (id === "savebobi") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#240B14]">
        <img
          src="/images/bobi-home/stage-3.jpg"
          alt={name}
          className={`h-full w-full object-cover transition-transform duration-300 ${
            locked ? "grayscale opacity-60" : "group-hover:scale-[1.06]"
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
      </div>
    );
  }

  if (id === "vocabtower") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#240B14]">
        <img
          src="/images/tower-boss/boss-arena.jpg"
          alt={name}
          className={`h-full w-full object-cover transition-transform duration-300 ${
            locked ? "grayscale opacity-60" : "group-hover:scale-[1.06]"
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
      </div>
    );
  }

  if (id === "voiceflash") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#240B14]">
        <img
          src="/images/speak-unlock/vault-door.svg"
          alt={name}
          className={`h-full w-full object-cover transition-transform duration-300 ${
            locked ? "grayscale opacity-60" : "group-hover:scale-[1.06]"
          }`}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(253,230,138,0.22) 0%, rgba(0,0,0,0.28) 100%)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden transition-transform duration-300 ${
        locked ? "grayscale opacity-75" : "group-hover:scale-[1.06]"
      }`}
    >
      {id === "millionaire" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="milBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14071A" />
              <stop offset="60%" stopColor="#2D0C24" />
              <stop offset="100%" stopColor="#120512" />
            </linearGradient>
            <radialGradient id="milSpot" cx="0.5" cy="0.15" r="0.65">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#9F1239" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#000" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="180" fill="url(#milBg)" />
          {/* Spotlight beams */}
          <polygon points="160,0 40,180 120,180" fill="#FBBF24" opacity="0.08" />
          <polygon points="160,0 200,180 280,180" fill="#FBBF24" opacity="0.08" />
          <rect width="320" height="180" fill="url(#milSpot)" />
          {/* Studio stage ring */}
          <ellipse cx="160" cy="158" rx="120" ry="18" fill="#4A1228" stroke="#F59E0B" strokeWidth="1.5" opacity="0.85" />
          {/* Question plaque */}
          <rect x="64" y="42" width="192" height="36" rx="18" fill="#2A0B1B" stroke="#FBBF24" strokeWidth="2" />
          <text x="160" y="65" textAnchor="middle" fill="#FEF3C7" fontSize="13" fontWeight="800">
            10.000 XP
          </text>
          {/* 4 Diamond Answer Bars */}
          <g fill="#220916" stroke="#D97706" strokeWidth="1.3">
            <rect x="44" y="92" width="108" height="22" rx="11" />
            <rect x="168" y="92" width="108" height="22" rx="11" />
            <rect x="44" y="122" width="108" height="22" rx="11" />
            <rect x="168" y="122" width="108" height="22" rx="11" fill="#059669" stroke="#6EE7B7" />
          </g>
          <g fill="#FDE68A" fontSize="9.5" fontWeight="800">
            <text x="58" y="106">A.</text>
            <text x="182" y="106">B.</text>
            <text x="58" y="136">C.</text>
            <text x="182" y="136" fill="#FFFFFF">D. ✓</text>
          </g>
        </svg>
      )}

      {id === "magicwheel" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="mwBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#260A15" />
              <stop offset="55%" stopColor="#421022" />
              <stop offset="100%" stopColor="#18060D" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#mwBg)" />
          <circle cx="105" cy="95" r="78" fill="#F59E0B" opacity="0.14" />
          {/* 8-slice colorful wheel */}
          <g transform="translate(105, 96)">
            <circle r="60" fill="#1F0810" stroke="#FDE68A" strokeWidth="3.5" />
            <path d="M0,0 L0,-56 A56,56 0 0,1 40,-40 Z" fill="#9F1239" />
            <path d="M0,0 L40,-40 A56,56 0 0,1 56,0 Z" fill="#D97706" />
            <path d="M0,0 L56,0 A56,56 0 0,1 40,40 Z" fill="#059669" />
            <path d="M0,0 L40,40 A56,56 0 0,1 0,56 Z" fill="#1D4ED8" />
            <path d="M0,0 L0,56 A56,56 0 0,1 -40,40 Z" fill="#7C3AED" />
            <path d="M0,0 L-40,40 A56,56 0 0,1 -56,0 Z" fill="#BE185D" />
            <path d="M0,0 L-56,0 A56,56 0 0,1 -40,-40 Z" fill="#0F766E" />
            <path d="M0,0 L-40,-40 A56,56 0 0,1 0,-56 Z" fill="#EA580C" />
            <circle r="15" fill="#FBBF24" stroke="#FFFBEB" strokeWidth="2" />
            <polygon points="0,-64 -6,-52 6,-52" fill="#FEF3C7" />
          </g>
          {/* Letter board on right */}
          <rect x="184" y="54" width="116" height="72" rx="12" fill="#2A0B17" stroke="#D97706" strokeWidth="1.5" />
          <g transform="translate(194, 72)">
            {["W", "I", "N"].map((ch, i) => (
              <g key={ch} transform={`translate(${i * 33}, 0)`}>
                <rect width="28" height="34" rx="6" fill="#FFFDF9" stroke="#F59E0B" strokeWidth="1.5" />
                <text x="14" y="23" textAnchor="middle" fill="#9F1239" fontSize="15" fontWeight="900">
                  {ch}
                </text>
              </g>
            ))}
          </g>
        </svg>
      )}

      {id === "lightning" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="ltBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1A0814" />
              <stop offset="55%" stopColor="#380E22" />
              <stop offset="100%" stopColor="#14050E" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#ltBg)" />
          {/* Lightning bolt */}
          <polygon points="108,14 68,94 102,94 84,164 148,76 112,76" fill="#FBBF24" opacity="0.92" />
          <polygon points="108,14 78,86 104,86 90,148 138,78 112,78" fill="#FEF3C7" opacity="0.7" />
          {/* 120s timer pill */}
          <rect x="172" y="28" width="112" height="28" rx="14" fill="#9F1239" stroke="#FDE68A" strokeWidth="1.5" />
          <text x="228" y="46" textAnchor="middle" fill="#FFFBEB" fontSize="12" fontWeight="800">
            120s · 10/10
          </text>
          {/* Ascending steps */}
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <rect
              key={n}
              x={152 + n * 22}
              y={148 - n * 14}
              width="16"
              height={n * 14}
              rx="3"
              fill={n <= 4 ? "#F59E0B" : "#FFFFFF"}
              opacity={n <= 4 ? 0.95 : 0.22}
            />
          ))}
        </svg>
      )}

      {id === "fishshoot" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="seaBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="55%" stopColor="#0369A1" />
              <stop offset="100%" stopColor="#082F49" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#seaBg)" />
          {/* Sunrays */}
          <polygon points="60,0 110,0 155,180 85,180" fill="#7DD3FC" opacity="0.14" />
          <polygon points="180,0 245,0 280,180 205,180" fill="#BAE6FD" opacity="0.12" />
          {/* Sand & Coral */}
          <path d="M0,152 Q90,140 170,154 T320,148 L320,180 L0,180 Z" fill="#D9B99B" opacity="0.85" />
          <path d="M22,158 C18,128 36,118 42,148 C48,122 64,126 56,158 Z" fill="#F43F5E" />
          <path d="M265,156 C260,122 282,115 288,145 C295,120 310,130 302,158 Z" fill="#10B981" />
          {/* Tropical Fish 1 */}
          <g transform="translate(88, 64)">
            <ellipse cx="0" cy="0" rx="26" ry="15" fill="#F97316" />
            <polygon points="-24,0 -38,-12 -38,12" fill="#FB923C" />
            <rect x="-8" y="-13" width="6" height="26" fill="#FFFFFF" opacity="0.9" />
            <circle cx="14" cy="-3" r="3" fill="#0F172A" />
          </g>
          {/* Tropical Fish 2 */}
          <g transform="translate(222, 88)">
            <ellipse cx="0" cy="0" rx="24" ry="14" fill="#2563EB" />
            <polygon points="22,0 36,-11 36,11" fill="#FACC15" />
            <circle cx="-12" cy="-3" r="3" fill="#0F172A" />
          </g>
          {/* Bubbles */}
          <circle cx="140" cy="52" r="4" fill="#E0F2FE" opacity="0.6" />
          <circle cx="154" cy="34" r="3" fill="#E0F2FE" opacity="0.5" />
          <circle cx="195" cy="46" r="4.5" fill="#E0F2FE" opacity="0.55" />
          {/* Brass Cannon */}
          <g transform="translate(160, 158)">
            <rect x="-8" y="-26" width="16" height="24" rx="5" fill="#9F1239" stroke="#FBBF24" strokeWidth="2" />
            <circle cx="0" cy="0" r="14" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.5" />
          </g>
        </svg>
      )}

      {id === "wordrain" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="rainBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1A0A0E" />
              <stop offset="65%" stopColor="#2C1018" />
              <stop offset="100%" stopColor="#4A1725" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#rainBg)" />
          {/* Rain streaks */}
          <g stroke="#FDE68A" strokeWidth="1.2" opacity="0.22">
            <line x1="40" y1="10" x2="28" y2="48" />
            <line x1="120" y1="22" x2="108" y2="60" />
            <line x1="210" y1="8" x2="198" y2="44" />
            <line x1="280" y1="30" x2="268" y2="66" />
          </g>
          {/* Danger horizon */}
          <line x1="0" y1="156" x2="320" y2="156" stroke="#F59E0B" strokeWidth="2.5" opacity="0.85" />
          {/* Falling word pills */}
          <rect x="44" y="34" width="66" height="24" rx="12" fill="#2B1118" stroke="#FDE68A" strokeOpacity="0.4" />
          <text x="77" y="50" textAnchor="middle" fill="#FAF5F0" fontSize="11" fontWeight="700">Curb</text>
          <rect x="122" y="76" width="84" height="28" rx="14" fill="#FAF5F0" stroke="#F59E0B" strokeWidth="2" />
          <text x="164" y="94" textAnchor="middle" fill="#8C2332" fontSize="12" fontWeight="800">Hallway</text>
          <rect x="218" y="48" width="62" height="24" rx="12" fill="#2B1118" stroke="#FDE68A" strokeOpacity="0.4" />
          <text x="249" y="64" textAnchor="middle" fill="#FAF5F0" fontSize="11" fontWeight="700">Fold</text>
        </svg>
      )}

      {id === "quiz" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="qzBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF7ED" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#qzBg)" />
          <circle cx="160" cy="54" r="24" fill="#9F1239" stroke="#F59E0B" strokeWidth="3" />
          <text x="160" y="59" textAnchor="middle" fill="#FFFBEB" fontSize="13" fontWeight="900">10s</text>
          <g transform="translate(46, 94)">
            <rect x="0" y="0" width="106" height="26" rx="8" fill="#FFFFFF" stroke="#D9C3A9" strokeWidth="1.5" />
            <rect x="122" y="0" width="106" height="26" rx="8" fill="#059669" />
            <rect x="0" y="34" width="106" height="26" rx="8" fill="#FFFFFF" stroke="#D9C3A9" strokeWidth="1.5" />
            <rect x="122" y="34" width="106" height="26" rx="8" fill="#FFFFFF" stroke="#D9C3A9" strokeWidth="1.5" />
            <text x="53" y="17" textAnchor="middle" fill="#2A1519" fontSize="10" fontWeight="800">A. Option</text>
            <text x="175" y="17" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">B. Correct ✓</text>
          </g>
        </svg>
      )}

      {id === "match" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="mtBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF3EA" />
              <stop offset="100%" stopColor="#EAD6C0" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#mtBg)" />
          <line x1="125" y1="62" x2="195" y2="112" stroke="#10B981" strokeWidth="3" strokeDasharray="5 4" />
          <g transform="translate(46, 40) rotate(-4)">
            <rect width="84" height="50" rx="10" fill="#FFFDF9" stroke="#9F1239" strokeWidth="2" />
            <text x="42" y="30" textAnchor="middle" fill="#9F1239" fontSize="13" fontWeight="800">Lean</text>
          </g>
          <g transform="translate(186, 86) rotate(4)">
            <rect width="88" height="50" rx="10" fill="#FFFDF9" stroke="#10B981" strokeWidth="2" />
            <text x="44" y="30" textAnchor="middle" fill="#065F46" fontSize="12" fontWeight="800">dựa vào</text>
          </g>
        </svg>
      )}

      {id === "scramble" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="scBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4B3123" />
              <stop offset="100%" stopColor="#24150F" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#scBg)" />
          {/* Burgundy wooden rack */}
          <rect x="34" y="102" width="252" height="36" rx="10" fill="#44161D" stroke="#D97706" strokeOpacity="0.45" />
          {["C", "L", "I", "M", "B"].map((ch, i) => (
            <g key={ch} transform={`translate(${54 + i * 44}, ${56 + (i % 2 === 0 ? -4 : 4)}) rotate(${i % 2 === 0 ? -3 : 3})`}>
              <rect width="36" height="42" rx="7" fill="#FCF4E6" stroke="#D9B88C" strokeWidth="1.5" />
              <text x="18" y="27" textAnchor="middle" fill="#291A12" fontSize="18" fontWeight="900">{ch}</text>
            </g>
          ))}
        </svg>
      )}

      {id === "listen" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="lsBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EFE7DD" />
              <stop offset="100%" stopColor="#D6C5B3" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#lsBg)" />
          {/* Hi-Fi Cassette Deck */}
          <rect x="52" y="34" width="216" height="112" rx="16" fill="#2A1D20" stroke="#D97706" strokeOpacity="0.4" strokeWidth="2" />
          <rect x="76" y="54" width="168" height="54" rx="8" fill="#F9F2E7" />
          <rect x="76" y="54" width="168" height="14" rx="4" fill="#9F1239" />
          <circle cx="116" cy="86" r="12" fill="#2A1D20" stroke="#D97706" strokeWidth="2" />
          <circle cx="204" cy="86" r="12" fill="#2A1D20" stroke="#D97706" strokeWidth="2" />
          <rect x="136" y="80" width="48" height="12" rx="3" fill="#1D1416" />
          <rect x="122" y="118" width="76" height="16" rx="8" fill="#9F1239" />
        </svg>
      )}

      {id === "typing10" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="180" fill="#271C1F" />
          <rect x="30" y="36" width="260" height="108" rx="14" fill="#3A2B2E" stroke="#D97706" strokeOpacity="0.35" strokeWidth="2" />
          {["Q", "W", "E", "R", "T", "Y"].map((k, i) => (
            <g key={k} transform={`translate(${48 + i * 38}, 52)`}>
              <rect width="32" height="32" rx="6" fill="#FCF9F5" />
              <text x="16" y="21" textAnchor="middle" fill="#2F2326" fontSize="12" fontWeight="800">{k}</text>
            </g>
          ))}
          {["A", "S", "D", "F", "G"].map((k, i) => (
            <g key={k} transform={`translate(${64 + i * 38}, 92)`}>
              <rect width="32" height="32" rx="6" fill={k === "F" ? "#9F1239" : "#FCF9F5"} />
              <text x="16" y="21" textAnchor="middle" fill={k === "F" ? "#FFFFFF" : "#2F2326"} fontSize="12" fontWeight="800">{k}</text>
            </g>
          ))}
        </svg>
      )}

      {id === "multichoice" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="180" fill="#E4D6C6" />
          <rect x="58" y="26" width="204" height="132" rx="14" fill="#45221C" />
          <rect x="122" y="18" width="76" height="14" rx="7" fill="#D97706" />
          <rect x="72" y="38" width="176" height="108" rx="8" fill="#FFFDF9" />
          <rect x="86" y="54" width="16" height="16" rx="4" fill="#059669" />
          <rect x="110" y="58" width="110" height="8" rx="4" fill="#9F1239" opacity="0.75" />
          <rect x="86" y="82" width="16" height="16" rx="4" fill="#059669" />
          <rect x="110" y="86" width="94" height="8" rx="4" fill="#D97706" opacity="0.75" />
          <rect x="86" y="110" width="16" height="16" rx="4" fill="none" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="110" y="114" width="84" height="8" rx="4" fill="#CBD5E1" />
        </svg>
      )}

      {id === "blockblast" && (
        <svg viewBox="0 0 320 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect width="320" height="180" fill="#2A1B2E" />
          <circle cx="160" cy="90" r="56" fill="#A855F7" opacity="0.18" />
          <g transform="translate(54, 62)">
            <rect width="84" height="54" rx="12" fill="#7E22CE" stroke="#E9D5FF" strokeWidth="2" />
            <text x="42" y="32" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">Fast</text>
          </g>
          <g transform="translate(182, 62)">
            <rect width="84" height="54" rx="12" fill="#9F1239" stroke="#FDE68A" strokeWidth="2" />
            <text x="42" y="32" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">Quick</text>
          </g>
          <polygon points="160,72 166,86 180,90 166,94 160,108 154,94 140,90 154,86" fill="#FDE68A" />
        </svg>
      )}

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
