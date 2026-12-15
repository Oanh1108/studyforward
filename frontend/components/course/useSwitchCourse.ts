"use client";

import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo, type SupportedLanguage } from '@/lib/languages';
import { toast } from '@/lib/toastStore';

/** Changing language is moving to another course: it opens on that course's home. */
export function useSwitchCourse() {
  const { currentLanguage, switchLanguage } = useAuth();
  const router = useRouter();
  return async (language: SupportedLanguage) => {
    if (language === currentLanguage) return;
    await switchLanguage(language);
    toast.success(`Đã chuyển sang khóa ${getLanguageInfo(language).name}`);
    router.push('/dashboard');
  };
}
