'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/authContext';
import { track } from '@/lib/analytics';

/** Call-to-action that goes to the dashboard for signed-in users and to registration for everyone else. */
/** `source` names where the button sits, so conversion tracking can tell the buttons apart. */
export default function StartLink({ className, children, source }: { className?: string; children: ReactNode; source: string }) {
  const { isAuthenticated } = useAuth();
  return (
    <Link href={isAuthenticated ? '/dashboard' : '/register'} className={className} onClick={() => track('cta_click', { source })}>
      {children}
    </Link>
  );
}
