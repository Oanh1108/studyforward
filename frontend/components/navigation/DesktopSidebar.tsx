"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Trophy } from 'lucide-react';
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

type GroupId = 'learning' | 'vocabulary' | 'tools';

// Only one group is open at a time, so the menu fits a short laptop screen without scrolling.
const STORAGE_KEY = 'sidebar-open-group';

const NAV_GROUPS: { id: GroupId; label: string; tabs: typeof LEARNING_TABS }[] = [
  { id: 'learning', label: 'Học tập', tabs: LEARNING_TABS },
  { id: 'vocabulary', label: 'Từ vựng', tabs: VOCABULARY_TABS },
  { id: 'tools', label: 'Công cụ', tabs: TOOLS_TABS },
];

function findGroupForTab(tab: ActiveTab): GroupId | null {
  for (const group of NAV_GROUPS) {
    if (group.tabs.some((item) => item.id === tab)) {
      return group.id;
    }
  }
  return null;
}

/** The group last opened by hand ('none' = all closed); Học tập until there is a choice. */
function savedGroup(): GroupId | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'none') return null;
    return NAV_GROUPS.find((group) => group.id === saved)?.id ?? 'learning';
  } catch {
    return 'learning';
  }
}

/** Fixed collapsible left sidebar for desktop (Notion / Linear style). */
export function DesktopSidebar({ activeTab, onSelectTab, collapsed, onToggleCollapse }: DesktopSidebarProps) {
  const { isAdmin } = useAuth();
  const [openGroup, setOpenGroup] = useState<GroupId | null>('learning');

  // The group of the current page opens; elsewhere the saved choice applies. Runs after mount so SSR matches.
  useEffect(() => {
    setOpenGroup(findGroupForTab(activeTab) ?? savedGroup());
  }, [activeTab]);

  const toggleGroup = (id: GroupId) => {
    const next = openGroup === id ? null : id;
    setOpenGroup(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ?? 'none');
    } catch {
      // storage blocked: the choice lasts until the page is left
    }
  };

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

      <nav aria-label="Menu chính" className={`flex-1 space-y-3 overflow-y-auto py-3 ${collapsed ? 'px-2' : 'px-3'}`}>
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

        {NAV_GROUPS.map((group) => {
          const isOpen = openGroup === group.id;
          const showLinks = collapsed || isOpen;
          const panelId = `sidebar-group-${group.id}`;

          return (
            <div key={group.id}>
              {collapsed ? (
                <div className="my-2 border-t border-[var(--border)]" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)]"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${isOpen ? '' : '-rotate-90'}`}
                  />
                </button>
              )}
              <div id={panelId} hidden={!showLinks} className={collapsed ? 'space-y-0.5' : 'mt-1.5 space-y-0.5'}>
                {showLinks &&
                  group.tabs.map(({ id, label, href, icon: Icon }) => {
                    const active = activeTab === id;
                    return (
                      <Link
                        key={id}
                        href={href}
                        onClick={() => onSelectTab(id)}
                        aria-current={active ? 'page' : undefined}
                        title={label}
                        className={itemClass(active)}
                      >
                        <Icon className={iconClass(active)} />
                        {!collapsed && <span>{label}</span>}
                      </Link>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
