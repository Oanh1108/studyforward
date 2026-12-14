"use client";

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, PanelLeftClose, PanelLeftOpen, Trophy, Users } from 'lucide-react';
import { useUnreadMessages } from '@/lib/useUnreadMessages';
import { useAuth } from '@/lib/authContext';
import { ActiveTab, UserStats } from '@/components/learning/types';
import { IconHome, IconShield } from '@/components/learning/icons';
import { LEARNING_TABS, VOCABULARY_TABS, TOOLS_TABS } from '@/components/learning/hub/LearningTabs';
import { StudyForwardLogo } from '@/components/StudyForwardLogo';
import { UserMenu } from '@/components/navigation/UserMenu';

interface DesktopSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  stats: UserStats;
  collapsed: boolean;
  animateWidth?: boolean;
  onToggleCollapse: () => void;
}

const ALL_FEATURE_TABS = [...LEARNING_TABS, ...VOCABULARY_TABS, ...TOOLS_TABS];

/** Fixed collapsible left sidebar for desktop (Notion / Linear style). */
export function DesktopSidebar({ activeTab, onSelectTab, stats, collapsed, animateWidth = false, onToggleCollapse }: DesktopSidebarProps) {
  const { isAdmin } = useAuth();
  const unread = useUnreadMessages();
  const asideRef = useRef<HTMLElement>(null);
  // The rail has only icons when collapsed, so a name shows beside the icon on hover and on keyboard focus.
  // It is drawn outside the scrolling list, which would otherwise cut it off.
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  const railTip = (label: string) =>
    collapsed
      ? {
          'aria-label': label,
          onMouseEnter: show(label),
          onFocus: show(label),
          onMouseLeave: () => setTip(null),
          onBlur: () => setTip(null),
        }
      : { title: label };
  function show(label: string) {
    return (e: React.SyntheticEvent<HTMLElement>) => {
      const aside = asideRef.current?.getBoundingClientRect();
      const item = e.currentTarget.getBoundingClientRect();
      if (aside) setTip({ label, top: item.top - aside.top + item.height / 2 });
    };
  }

  const itemClass = (active: boolean) =>
    `relative flex items-center rounded-xl text-[13px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${
      collapsed ? 'justify-center px-2 py-1.5' : 'gap-2.5 pl-3.5 pr-3 py-2'
    } ${
      active
        ? 'bg-[var(--brand-light)] font-bold text-[var(--brand-text)] shadow-2xs before:absolute before:left-1 before:top-2 before:bottom-2 before:w-1 before:rounded-full before:bg-[var(--brand)]'
        : `font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${collapsed ? '' : 'hover:translate-x-0.5'}`
    }`;

  const iconClass = (active: boolean) =>
    `h-4 w-4 shrink-0 ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`;

  const isDashboard = activeTab === 'dashboard' || activeTab === 'overview';

  return (
    <aside
      ref={asideRef}
      aria-label="Điều hướng chính"
      className={`hidden md:flex sticky top-0 z-40 h-dvh shrink-0 flex-col border-r border-[var(--border)]/70 bg-[var(--bg-card)]/95 backdrop-blur-xl shadow-[1px_0_16px_rgba(15,23,42,0.03)] select-none ${
        animateWidth ? 'transition-[width] duration-200 ' : ''
      }${
        collapsed ? 'w-[68px]' : 'w-56 xl:w-60'
      }`}
    >
      <div className={`flex h-14 items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        {!collapsed && <StudyForwardLogo size="sm" />}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav aria-label="Menu chính" className={`hide-scrollbar flex-1 overflow-y-auto ${collapsed ? 'space-y-1 px-2 py-2' : 'space-y-1 px-3 py-3'}`}>
        <div className="space-y-1">
          <Link
            href="/dashboard"
            onClick={() => onSelectTab('dashboard')}
            aria-current={isDashboard ? 'page' : undefined}
            {...railTip('Trang chủ')}
            className={itemClass(isDashboard)}
          >
            <IconHome className={iconClass(isDashboard)} />
            {!collapsed && <span>Trang chủ</span>}
          </Link>
          <Link
            href="/leaderboard"
            onClick={() => onSelectTab('leaderboard')}
            aria-current={activeTab === 'leaderboard' ? 'page' : undefined}
            {...railTip('Đua top')}
            className={itemClass(activeTab === 'leaderboard')}
          >
            <Trophy className={iconClass(activeTab === 'leaderboard')} />
            {!collapsed && <span>Đua top</span>}
          </Link>
          <Link
            href="/community"
            onClick={() => onSelectTab('community')}
            aria-current={activeTab === 'community' ? 'page' : undefined}
            {...railTip('Phòng học chung')}
            className={itemClass(activeTab === 'community')}
          >
            <Users className={iconClass(activeTab === 'community')} />
            {!collapsed && <span>Phòng học chung</span>}
          </Link>
          <Link
            href="/messages"
            onClick={() => onSelectTab('messages')}
            aria-current={activeTab === 'messages' ? 'page' : undefined}
            {...railTip('Tin nhắn')}
            className={itemClass(activeTab === 'messages')}
          >
            <MessageCircle className={iconClass(activeTab === 'messages')} />
            {!collapsed && <span>Tin nhắn</span>}
            {unread > 0 && (
              <span aria-label={`${unread} tin chưa đọc hoặc lời mời`} className={`${collapsed ? 'absolute right-1 top-0' : 'ml-auto'} flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white`}>{unread > 9 ? '9+' : unread}</span>
            )}
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => onSelectTab('admin')}
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              {...railTip('Quản trị')}
              className={itemClass(activeTab === 'admin')}
            >
              <IconShield className={iconClass(activeTab === 'admin')} />
              {!collapsed && <span>Quản trị</span>}
            </Link>
          )}
          {ALL_FEATURE_TABS.map(({ id, label, href, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <Link
                key={id}
                href={href}
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                {...railTip(label)}
                className={itemClass(active)}
              >
                <Icon className={iconClass(active)} />
                {!collapsed && <span>{label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-2.5">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <UserMenu
              stats={stats}
              placement="sidebar"
              onAvatarClick={() => onSelectTab('profile')}
              onNavigateTab={onSelectTab}
            />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <UserMenu
              stats={stats}
              placement="sidebar"
              showName
              onAvatarClick={() => onSelectTab('profile')}
              onNavigateTab={onSelectTab}
            />
          </div>
        )}
      </div>
      {collapsed && tip && (
        <span
          role="tooltip"
          style={{ top: tip.top }}
          className="pointer-events-none absolute left-[calc(100%+8px)] z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[var(--text-primary)] px-2.5 py-1.5 text-xs font-bold text-[var(--bg-card)] shadow-lg"
        >
          {tip.label}
        </span>
      )}
    </aside>
  );
}
