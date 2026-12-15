/** An open notebook with a pen, for the page that has nothing written on it yet. */
export function NotebookArt() {
  return (
    <svg viewBox="0 0 220 150" className="mx-auto h-32 w-auto" aria-hidden="true">
      <ellipse cx="110" cy="134" rx="92" ry="9" fill="#0ea5e9" opacity="0.12" />
      <path d="M22 34c30-12 62-10 88 6v88c-26-14-58-16-88-6z" fill="#fff" stroke="#7dd3fc" strokeWidth="3" strokeLinejoin="round" />
      <path d="M198 34c-30-12-62-10-88 6v88c26-14 58-16 88-6z" fill="#fff" stroke="#7dd3fc" strokeWidth="3" strokeLinejoin="round" />
      <g stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M36 54c20-5 40-4 60 5M36 70c20-5 40-4 60 5M36 86c20-5 40-4 60 5M36 102c12-3 24-3 36 0" />
        <path d="M124 59c20-9 40-10 60-5M124 75c20-9 40-10 60-5M124 91c12-6 24-8 36-7" />
      </g>
      <g transform="rotate(38 166 88)">
        <rect x="160" y="36" width="13" height="78" rx="4" fill="#fbbf24" />
        <rect x="160" y="36" width="13" height="13" rx="4" fill="#fb7185" />
        <path d="M160 114h13l-6.5 15z" fill="#fde68a" />
        <path d="M164 123l2.5 6 2.5-6z" fill="#334155" />
      </g>
    </svg>
  );
}
