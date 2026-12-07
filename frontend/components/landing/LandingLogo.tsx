import Link from 'next/link';
import Image from 'next/image';

/**
 * The brand monogram (public/brand-logo.png) cropped tighter than the app's own logo component, which leaves wide
 * white margins around the circle and reads too small in a header. Same artwork, larger on screen.
 */
export default function LandingLogo({ onDark = false, size = 44 }: { onDark?: boolean; size?: number }) {
  return (
    <Link href="/" aria-label="StudyForward, trang chủ" className="inline-flex select-none items-center gap-3">
      <span className="relative block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }}>
        <Image src="/brand-logo.png" alt="" width={size * 2} height={size * 2} priority className="h-full w-full scale-[1.55] object-contain" />
      </span>
      <span className={`lp-display text-[1.35rem] font-bold tracking-tight ${onDark ? 'text-white' : 'text-[var(--lp-ink)]'}`}>StudyForward</span>
    </Link>
  );
}
