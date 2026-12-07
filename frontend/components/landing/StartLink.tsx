'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/authContext';

/** Call-to-action that goes to the dashboard for signed-in users and to registration for everyone else. */
export default function StartLink({ className, children }: { className?: string; children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  return (
    <Link href={isAuthenticated ? '/dashboard' : '/register'} className={className}>
      {children}
    </Link>
  );
}
