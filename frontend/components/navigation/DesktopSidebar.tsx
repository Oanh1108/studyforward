"use client";

import React from 'react';
import Link from 'next/link';
import { PanelLeftClose, PanelLeftOpen, Trophy } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { ActiveTab } from '@/components/learning/types';
import { IconHome, IconFire, IconShield } from '@/components/learning/icons';
import { LEARNING_TABS, VOCABULARY_TABS, TOOLS_TABS } from '@/components/learning/hub/LearningTabs';
import { StudyForwardLogo } from '@/components/StudyForwardLogo';

interface DesktopSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

/** Fixed collapsible left sidebar for desktop (Notion / Linear style). */
export function DesktopSidebar({ activeTab, onSelectTab, collapsed, onToggleCollapse }: DesktopSidebarProps) {
  const { isAdmin } = useAuth();

  const itemClass = (active: boolean) =>
    `flex items-center rounded-xl py-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${
      collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
    } ${
      active
        ? 'bg-[var(--brand-light)] font-bold text-[var(--brand-text)]'
        : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
    }`;

  const iconClass = (active: boolean) =>
    `h-4 w-4 shrink-0 ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`;

  const isDashboard = activeTab === 'dashboard' || activeTab === 'overview';

  return (
    <aside
      aria-label="Điều hướng chính"
      className={`hidden md:flex sticky top-0 z-40 h-screen shrink-0 flex-col bg-[var(--bg-card)]/95 backdrop-blur-xl transition-[width] duration-200 select-none ${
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

      <nav aria-label="Menu chính" className={`flex-1 space-y-4 overflow-y-auto py-4 ${collapsed ? 'px-2' : 'px-3'}`}>
        <div className="space-y-1">
          <Link
            href="/dashboard"
            onClick={() => onSelectTab('dashboard')}
            aria-current={isDashboard ? 'page' : undefined}
            title="Trang chủ"
            className={itemClass(isDashboard)}
          >
            <IconHome className={iconClass(isDashboard)} />
            {!collapsed && <span>Trang chủ</span>}
          </Link>
          <Link
            href="/analytics"
            onClick={() => onSelectTab('analytics')}
            aria-current={activeTab === 'analytics' ? 'page' : undefined}
            title="Tiến độ"
            className={itemClass(activeTab === 'analytics')}
          >
            <IconFire className={iconClass(activeTab === 'analytics')} />
            {!collapsed && <span>Tiến độ</span>}
          </Link>
          <Link
            href="/leaderboard"
            onClick={() => onSelectTab('leaderboard')}
            aria-current={activeTab === 'leaderboard' ? 'page' : undefined}
            title="Đua top"
            className={itemClass(activeTab === 'leaderboard')}
          >
            <Trophy className={iconClass(activeTab === 'leaderboard')} />
            {!collapsed && <span>Đua top</span>}
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => onSelectTab('admin')}
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              title="Quản trị"
              className={itemClass(activeTab === 'admin')}
            >
              <IconShield className={iconClass(activeTab === 'admin')} />
              {!collapsed && <span>Quản trị</span>}
            </Link>
          )}
        </div>

        <div>
          {collapsed ? (
            <div className="my-2 border-t border-[var(--border)]" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Học tập</p>
          )}
          <div className="space-y-0.5">
            {LEARNING_TABS.map(({ id, label, href, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <Link key={id} href={href} onClick={() => onSelectTab(id)} aria-current={active ? 'page' : undefined} title={label} className={itemClass(active)}>
                  <Icon className={iconClass(active)} />
                  {!collapsed && <span>{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          {collapsed ? (
            <div className="my-2 border-t border-[var(--border)]" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Từ vựng</p>
          )}
          <div className="space-y-0.5">
            {VOCABULARY_TABS.map(({ id, label, href, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <Link key={id} href={href} onClick={() => onSelectTab(id)} aria-current={active ? 'page' : undefined} title={label} className={itemClass(active)}>
                  <Icon className={iconClass(active)} />
                  {!collapsed && <span>{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          {collapsed ? (
            <div className="my-2 border-t border-[var(--border)]" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Công cụ</p>
          )}
          <div className="space-y-0.5">
            {TOOLS_TABS.map(({ id, label, href, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <Link key={id} href={href} onClick={() => onSelectTab(id)} aria-current={active ? 'page' : undefined} title={label} className={itemClass(active)}>
                  <Icon className={iconClass(active)} />
                  {!collapsed && <span>{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </aside>
  );
}
