'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';

const HIDE_CLASS = 'lp-redirecting';

/**
 * Sends signed-in visitors to the dashboard. If a saved token exists, the landing page is hidden right away so
 * a returning user does not see it flash before the redirect; it comes back if the token turns out to be invalid.
 */
export default function AuthRedirect() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!(localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken'));
    if (hasToken) document.documentElement.classList.add(HIDE_CLASS);
    return () => document.documentElement.classList.remove(HIDE_CLASS);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated) router.replace('/dashboard');
    else document.documentElement.classList.remove(HIDE_CLASS);
  }, [isAuthenticated, isLoading, router]);

  return null;
}
