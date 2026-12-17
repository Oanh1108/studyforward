"use client";

import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/authContext';
import { getLanguageInfo, type SupportedLanguage } from '@/lib/languages';
import { translate } from '@/lib/i18n';
import { toast } from '@/lib/toastStore';

/** Changing language is moving to another course: it opens on that course's home. */
export function useSwitchCourse() {
  const { currentLanguage, switchLanguage } = useAuth();
  const router = useRouter();
  return async (language: SupportedLanguage) => {
    if (language === currentLanguage) return;
    await switchLanguage(language);
    const info = getLanguageInfo(language);
    const langLabel = language === 'en' ? info.name : info.nativeName;
    toast.success(translate(language, 'Đã chuyển sang khóa {lang}', { lang: langLabel }));
    router.push('/dashboard');
  };
}
