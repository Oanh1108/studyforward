"use client";

import { useState } from 'react';

/** The learner's picture, or their initials. No outside service is asked, so nobody's name leaves the site. */
export function Avatar({ name, src, className = 'h-10 w-10 text-sm' }: { name: string; src: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const initials = name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand-light)] font-extrabold text-[var(--brand-text)] ${className}`}>
      {!broken && /^(https?:\/\/|\/|data:image\/)/.test(src) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        initials
      )}
    </span>
  );
}
