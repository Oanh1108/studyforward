"use client";

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { Trophy } from 'lucide-react';
import { ActiveTab } from '@/components/learning/types';
import {
  IconHome,
  IconCards,
  IconPlay,
  IconFire,
  IconShield,
} from '@/components/learning/icons';
import { getTabGroup } from '@/components/learning/Navigation';
import { MessageCircle } from 'lucide-react';
import { useUnreadMessages } from '@/lib/useUnreadMessages';

interface MobileBottomBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const navItems: { id: ActiveTab | string; label: string; icon: React.ComponentType<{ className?: string }>; href: string }[] = [
  { id: 'dashboard', label: 'Trang chủ', icon: IconHome, href: '/dashboard' },
  { id: 'vocabulary_hub', label: 'Từ vựng', icon: IconCards, href: '/vocabulary' },
  { id: 'tools', label: 'Công cụ', icon: IconPlay, href: '/notes' },
  { id: 'messages', label: 'Giao lưu', icon: MessageCircle, href: '/messages' },
  { id: 'analytics', label: 'Tiến độ', icon: IconFire, href: '/analytics' },
  { id: 'leaderboard', label: 'Đua top', icon: Trophy, href: '/leaderboard' },
];

export function MobileBottomBar({ activeTab, onSelectTab }: MobileBottomBarProps) {
  const { isAdmin } = useAuth();
  const t = useT();
  const unread = useUnreadMessages();

  const currentNavItems = isAdmin
    ? [...navItems, { id: 'admin' as ActiveTab, label: 'Quản trị', icon: IconShield, href: '/admin' }]
    : navItems;

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-card)]/90 backdrop-blur-xl border-t border-[var(--border)] px-1 py-1 flex items-center shadow-[0_-8px_20px_rgba(0,0,0,0.06)]"
      aria-label={t('Điều hướng chính trên di động')}
    >
      {currentNavItems.map((item) => {
        const Icon = item.icon;
        const isActive = getTabGroup(activeTab) === item.id;

        let targetTab = item.id as ActiveTab;
        if (item.id === 'vocabulary_hub') targetTab = 'vocabulary';
        if (item.id === 'tools') targetTab = 'notes';

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={() => onSelectTab(targetTab)}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center py-1 rounded-2xl transition-all relative ${
              isActive
                ? 'text-[var(--brand-text)] font-bold scale-105'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <div className={`p-1 rounded-xl ${isActive ? 'bg-[var(--brand-light)]' : ''}`}>
              <Icon className="w-5 h-5" />
            </div>
            <span className="whitespace-nowrap text-[10px] tracking-tight mt-0.5">
              {t(item.label)}
            </span>
            {item.id === 'messages' && unread > 0 && (
              <span aria-label={t('{n} tin chưa đọc hoặc lời mời', { n: unread })} className="absolute right-0.5 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

