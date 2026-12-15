import React from 'react';

/**
 * Friendly character studying English with flashcards & floating study badges.
 * Uses crisp vector shapes so it renders instantaneously across all DPIs and themes.
 */
export function VocabHeroIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Soft ambient background blob */}
      <ellipse cx="132" cy="102" rx="104" ry="72" fill="#DBEAFE" fillOpacity="0.65" className="dark:fill-[#1E3A5F]/50" />
      <ellipse cx="145" cy="96" rx="76" ry="54" fill="#EFF6FF" className="dark:fill-[#172C49]/75" />

      {/* Floating speech/word bubbles */}
      <g>
        <rect x="24" y="28" width="60" height="28" rx="12" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.5" />
        <text x="54" y="46" textAnchor="middle" fill="#1D4ED8" fontSize="11" fontWeight="800" fontFamily="system-ui, sans-serif">
          Hello!
        </text>
      </g>

      <g>
        <rect x="184" y="22" width="54" height="26" rx="11" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
        <text x="211" y="39" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="800" fontFamily="system-ui, sans-serif">
          +10 từ
        </text>
      </g>

      <g>
        <rect x="194" y="106" width="44" height="26" rx="10" fill="#D1FAE5" stroke="#10B981" strokeWidth="1.5" />
        <text x="216" y="123" textAnchor="middle" fill="#047857" fontSize="11" fontWeight="800" fontFamily="system-ui, sans-serif">
          A+
        </text>
      </g>

      {/* Sparkles */}
      <path d="M98 22L100.5 28.5L107 31L100.5 33.5L98 40L95.5 33.5L89 31L95.5 28.5L98 22Z" fill="#F59E0B" />
      <circle cx="42" cy="116" r="4" fill="#60A5FA" />
      <circle cx="228" cy="74" r="3.5" fill="#34D399" />

      {/* Desk surface */}
      <rect x="38" y="152" width="184" height="10" rx="5" fill="#93C5FD" fillOpacity="0.45" />

      {/* Character torso / sweater */}
      <path
        d="M84 152C84 128 102 114 130 114C158 114 176 128 176 152H84Z"
        fill="#2563EB"
      />
      {/* Sweater collar */}
      <path d="M116 115C121 122 139 122 144 115" stroke="#BFDBFE" strokeWidth="3" strokeLinecap="round" />

      {/* Neck & Head */}
      <rect x="122" y="98" width="16" height="18" rx="8" fill="#FDBA74" />
      <circle cx="130" cy="76" r="28" fill="#FED7AA" />

      {/* Hair */}
      <path
        d="M102 73C102 54 115 44 130 44C147 44 159 55 158 74C153 64 145 59 131 59C118 59 109 64 102 73Z"
        fill="#1E293B"
      />
      <circle cx="101" cy="76" r="5" fill="#FDBA74" />
      <circle cx="159" cy="76" r="5" fill="#FDBA74" />

      {/* Headphones */}
      <path d="M101 73C101 52 114 40 130 40C146 40 159 52 159 73" stroke="#0EA5E9" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="95" y="68" width="8" height="16" rx="4" fill="#0284C7" />
      <rect x="157" y="68" width="8" height="16" rx="4" fill="#0284C7" />

      {/* Glasses & Smile */}
      <circle cx="120" cy="77" r="7" fill="#FFFFFF" fillOpacity="0.45" stroke="#1E293B" strokeWidth="2" />
      <circle cx="140" cy="77" r="7" fill="#FFFFFF" fillOpacity="0.45" stroke="#1E293B" strokeWidth="2" />
      <line x1="127" y1="77" x2="133" y2="77" stroke="#1E293B" strokeWidth="2" />
      <circle cx="120" cy="77" r="2" fill="#0F172A" />
      <circle cx="140" cy="77" r="2" fill="#0F172A" />
      <path d="M123 89C126 93 134 93 137 89" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" />

      {/* Open book / flashcard in front */}
      <path d="M88 134L130 140V162L88 156V134Z" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="2" strokeLinejoin="round" />
      <path d="M172 134L130 140V162L172 156V134Z" fill="#F8FAFC" stroke="#60A5FA" strokeWidth="2" strokeLinejoin="round" />
      <line x1="96" y1="143" x2="120" y2="146" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="96" y1="150" x2="116" y2="152.5" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="140" y1="146" x2="164" y2="143" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="142" y1="152.5" x2="164" y2="150" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />

      {/* Hands holding book */}
      <circle cx="88" cy="147" r="6" fill="#FDBA74" />
      <circle cx="172" cy="147" r="6" fill="#FDBA74" />
    </svg>
  );
}

/**
 * Open book illustration for the vocabulary empty state.
 */
export function VocabEmptyBookIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <circle cx="90" cy="72" r="56" fill="#DBEAFE" fillOpacity="0.6" className="dark:fill-[#1E3A5F]/55" />
      {/* Book cover shadow */}
      <rect x="34" y="48" width="112" height="66" rx="10" fill="#2563EB" />
      {/* Left page */}
      <path d="M38 42C56 38 76 42 90 50V108C76 100 56 96 38 100V42Z" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="2" />
      {/* Right page */}
      <path d="M142 42C124 38 104 42 90 50V108C104 100 124 96 142 100V42Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="2" />
      {/* Page lines */}
      <line x1="50" y1="58" x2="78" y2="62" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
      <line x1="50" y1="70" x2="76" y2="74" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
      <line x1="50" y1="82" x2="72" y2="85" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />

      <line x1="102" y1="62" x2="130" y2="58" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
      <line x1="104" y1="74" x2="130" y2="70" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
      <line x1="108" y1="85" x2="130" y2="82" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />

      {/* Bookmark ribbon */}
      <path d="M114 43V70L120 65L126 70V42" fill="#F59E0B" />

      {/* Sparkles */}
      <path d="M90 18L92.5 24.5L99 27L92.5 29.5L90 36L87.5 29.5L81 27L87.5 24.5L90 18Z" fill="#F59E0B" />
      <circle cx="30" cy="36" r="4" fill="#34D399" />
      <circle cx="150" cy="38" r="3.5" fill="#60A5FA" />
    </svg>
  );
}
