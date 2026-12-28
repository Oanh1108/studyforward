"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import { AuthUser, useAuth } from '@/lib/authContext';
import { LANGUAGE_LIST, SupportedLanguage } from '@/lib/languages';
import { UserStats, ActiveTab } from '@/components/learning/types';
import { IconShield, IconUser } from '@/components/learning/icons';
import { LogoutButton } from '@/components/LogoutButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useSwitchCourse } from '@/components/course/useSwitchCourse';
import { useT } from '@/lib/i18n/useT';

interface UserMenuProps {
  stats: UserStats;
  onAvatarClick?: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  placement?: 'header' | 'sidebar';
  showName?: boolean;
}

export function UserMenu({
  stats,
  onAvatarClick,
  onNavigateTab,
  placement = 'header',
  showName = false,
}: UserMenuProps) {
  const { user, isAdmin, currentLanguage } = useAuth();
  const t = useT();
  const switchCourse = useSwitchCourse();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click or ESC key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!user) {
    return (
      <Link
        href="/login"
        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all whitespace-nowrap"
      >
        {t('Đăng nhập')}
      </Link>
    );
  }

  const avatarUrl = stats?.avatar || (user as AuthUser & { avatar?: string })?.avatar;
  const initial = (user?.name || 'U').charAt(0).toUpperCase();

  return (
    <div className={`relative ${showName ? 'min-w-0 flex-1' : 'shrink-0'}`} ref={dropdownRef}>
      {/* which course this is, when it is not the English one */}
      {currentLanguage !== 'en' && (
        <span data-testid="course-badge" aria-hidden="true" className={`pointer-events-none absolute -top-1 z-10 rounded-md border border-[var(--bg-card)] bg-[var(--brand)] px-1 text-[9px] font-black leading-4 text-[var(--on-brand)] ${showName ? 'left-7' : '-right-2'}`}>
          {currentLanguage.toUpperCase()}
        </span>
      )}

      {/* Avatar Trigger Button */}
      <button
        type="button"
        onClick={() => setDropdownOpen((prev) => !prev)}
        className={
          showName
            ? 'flex w-full min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer'
            : 'w-9 h-9 rounded-full border border-[var(--border)] hover:ring-2 hover:ring-[var(--brand)]/40 overflow-hidden shrink-0 transition-all active:scale-95 flex items-center justify-center bg-gradient-to-tr from-indigo-600 to-blue-500 text-white text-xs font-black cursor-pointer'
        }
        title={user.name || t('Tài khoản')}
        aria-label={t('Menu tài khoản')}
        aria-expanded={dropdownOpen}
      >
        <span
          className={
            showName
              ? 'w-9 h-9 rounded-full border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center bg-gradient-to-tr from-indigo-600 to-blue-500 text-white text-xs font-black'
              : 'contents'
          }
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={user.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=4f46e5&color=fff`;
              }}
            />
          ) : (
            <span>{initial}</span>
          )}
        </span>
        {showName && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold text-[var(--text-primary)]">{user.name}</span>
            <span className="block truncate text-[11px] text-[var(--text-muted)]">{t('Tài khoản')}</span>
          </span>
        )}
      </button>

      {/* Account Dropdown Card */}
      {dropdownOpen && (
        <div
          className={`absolute w-64 rounded-2xl bg-[var(--bg-card)] border border-[var(--border)] shadow-2xl p-2.5 z-50 animate-fade-up space-y-2.5 ${
            placement === 'sidebar'
              ? showName
                ? 'left-0 bottom-full mb-2'
                : 'left-full bottom-0 ml-2.5'
              : 'right-0 top-full mt-2'
          }`}
        >
          {/* User Info Header */}
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-subtle)]/75 p-2.5">
            <span className="w-9 h-9 rounded-full border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center bg-gradient-to-tr from-indigo-600 to-blue-500 text-white text-xs font-black">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <span>{initial}</span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <div className="font-bold text-sm text-[var(--text-primary)] truncate" title={user.name}>
                  {user.name}
                </div>
                <span className="shrink-0 text-[9px] font-black px-1.5 py-0.5 rounded-md bg-[var(--brand-light)] text-[var(--brand-text)] uppercase">
                  {user.role}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] truncate" title={user.email}>
                {user.email}
              </div>
            </div>
          </div>

          {/* Language Switcher */}
          <div className="px-1">
            <div className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
              {t('Khóa đang học')}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {LANGUAGE_LIST.map((lang) => {
                const active = lang.code === currentLanguage;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    title={lang.name}
                    aria-label={lang.name}
                    aria-pressed={active}
                    onClick={() => void switchCourse(lang.code as SupportedLanguage)}
                    className={`py-1.5 rounded-lg text-center text-xs font-extrabold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--brand)] text-[var(--on-brand)] border-[var(--brand)] shadow-xs'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-transparent hover:border-[var(--border)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {lang.code.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Links */}
          <div className="space-y-1 border-t border-[var(--border)]/70 pt-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  if (onNavigateTab) onNavigateTab('admin');
                }}
                className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-[var(--brand-text)] bg-[var(--brand-light)]/70 hover:bg-[var(--brand-light)] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <IconShield className="w-4 h-4 text-[var(--brand-text)] shrink-0" />
                <span>{t('Khu vực Quản trị')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                if (onAvatarClick) onAvatarClick();
              }}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <IconUser className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <span>{t('Hồ sơ cá nhân')}</span>
            </button>

            <Link
              href="/profile"
              onClick={() => setDropdownOpen(false)}
              className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 transition-colors"
            >
              <Settings className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <span>{t('Cài đặt')}</span>
            </Link>

            {placement !== 'sidebar' && (
              <div className="sm:hidden flex items-center justify-between px-2.5 py-1.5 pt-2 border-t border-[var(--border)]">
                <span className="text-xs text-[var(--text-secondary)]">{t('Giao diện')}</span>
                <ThemeToggle />
              </div>
            )}
          </div>

          {/* Logout Section */}
          <div className="pt-2 border-t border-[var(--border)]/70">
            <LogoutButton
              showLabel={true}
              className="w-full justify-start rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 dark:hover:bg-rose-900/40"
            />
          </div>
        </div>
      )}
    </div>
  );
}
