"use client";

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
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
  { id: 'messages', label: 'Tin nhắn', icon: MessageCircle, href: '/messages' },
  { id: 'analytics', label: 'Tiến độ', icon: IconFire, href: '/analytics' },
  { id: 'leaderboard', label: 'Đua top', icon: Trophy, href: '/leaderboard' },
];

export function MobileBottomBar({ activeTab, onSelectTab }: MobileBottomBarProps) {
  const { isAdmin } = useAuth();
  const unread = useUnreadMessages();

  const currentNavItems = isAdmin
    ? [...navItems, { id: 'admin' as ActiveTab, label: 'Quản trị', icon: IconShield, href: '/admin' }]
    : navItems;

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-card)]/90 backdrop-blur-xl border-t border-[var(--border)] px-2 py-1 flex items-center justify-around shadow-[0_-8px_20px_rgba(0,0,0,0.06)] overflow-x-auto overflow-y-hidden snap-x"
      aria-label="Điều hướng chính trên di động"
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
            className={`flex-shrink-0 snap-center flex flex-col items-center justify-center py-1 px-2.5 rounded-2xl transition-all relative ${
              isActive
                ? 'text-[var(--brand-text)] font-bold scale-105'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <div className={`p-1 rounded-xl ${isActive ? 'bg-[var(--brand-light)]' : ''}`}>
              <Icon className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5">
              {item.label}
            </span>
            {item.id === 'messages' && unread > 0 && (
              <span aria-label={`${unread} tin chưa đọc hoặc lời mời`} className="absolute right-0.5 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

