"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Lock, LockOpen, ShieldMinus, ShieldPlus, Trash2 } from 'lucide-react';
import { PresenceRoster } from '@/components/presence/PresenceRoster';
import {
  adminApi,
  AdminStats,
  AdminUserItem,
} from '@/lib/adminApi';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { UI_LOCALE } from '@/lib/i18n';
import { Select } from '@/components/ui/Select';
import { errorMessage } from '@/lib/errors';
import { AdminThemeManager } from './AdminThemeManager';
import { AdminContentManager } from './AdminContentManager';
import { AdminStudyTable } from './AdminStudyTable';

// rows are numbered through the pages, so a deleted account leaves no gap
const USERS_PER_PAGE = 10;

export function AdminView() {
  const { user, currentLanguage } = useAuth();
  const t = useT();

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'overview' | 'study' | 'users' | 'content' | 'themes'>(() => {
    if (typeof window !== 'undefined') {
      const target = window.sessionStorage.getItem('sf:admin-tab');
      if (target === 'themes') {
        window.sessionStorage.removeItem('sf:admin-tab');
        return 'themes';
      }
    }
    return 'overview';
  });

  // Stats
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // User management state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [usersLoading, setUsersLoading] = useState(false);

  // Modal Dialogs
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    actionLabel: string;
    actionType: 'danger' | 'primary';
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    actionLabel: '',
    actionType: 'primary',
    onConfirm: async () => {},
  });

  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch Overview Stats
  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const data = await adminApi.getStats();
      setStats(data);
    } catch (err) {
      showToast(errorMessage(err, t('Không thể tải thống kê')), 'error');
    } finally {
      setStatsLoading(false);
    }
  }, [t]);

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const data = await adminApi.getUsers({
        search: userSearch,
        role: userRoleFilter,
        status: userStatusFilter,
        page: usersPage,
        limit: USERS_PER_PAGE,
      });
      setUsers(data.users);
      setUsersTotal(data.total);
      setUsersTotalPages(data.totalPages);
    } catch (err) {
      showToast(errorMessage(err, t('Không thể tải danh sách tài khoản')), 'error');
    } finally {
      setUsersLoading(false);
    }
  }, [userSearch, userRoleFilter, userStatusFilter, usersPage, t]);

  // Initial & Tab Switch Loader
  useEffect(() => {
    if (activeTab === 'overview') fetchStats();
    if (activeTab === 'users') fetchUsers();
  }, [activeTab, fetchStats, fetchUsers]);

  // Handle User Lock / Unlock
  const handleToggleLock = (targetUser: AdminUserItem) => {
    const isLocking = !targetUser.isLocked;
    setConfirmModal({
      isOpen: true,
      title: isLocking ? t('Xác nhận khóa tài khoản') : t('Xác nhận mở khóa tài khoản'),
      message: isLocking
        ? t('Bạn có chắc chắn muốn khóa tài khoản "{name}" ({email})? Người dùng này sẽ bị chấm dứt phiên đăng nhập ngay lập tức.', { name: targetUser.name, email: targetUser.email })
        : t('Bạn có muốn mở khóa cho tài khoản "{name}" ({email}) để họ có thể đăng nhập bình thường?', { name: targetUser.name, email: targetUser.email }),
      actionLabel: isLocking ? t('Khóa tài khoản') : t('Mở khóa'),
      actionType: isLocking ? 'danger' : 'primary',
      onConfirm: async () => {
        try {
          setIsSubmittingAction(true);
          await adminApi.setUserLock(targetUser.id, isLocking);
          showToast(isLocking ? t('Đã khóa tài khoản {email}', { email: targetUser.email }) : t('Đã mở khóa tài khoản {email}', { email: targetUser.email }));
          fetchUsers();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err) {
          showToast(errorMessage(err, t('Thao tác thất bại')), 'error');
        } finally {
          setIsSubmittingAction(false);
        }
      },
    });
  };

  // Handle Change Role
  const handleChangeRole = (targetUser: AdminUserItem) => {
    const newRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setConfirmModal({
      isOpen: true,
      title: t('Xác nhận đổi vai trò tài khoản'),
      message: t('Bạn có chắc muốn chuyển vai trò của "{name}" ({email}) từ {oldRole} sang {newRole}? Quyền hạn mới sẽ có hiệu lực ngay lập tức.', {
        name: targetUser.name,
        email: targetUser.email,
        oldRole: targetUser.role.toUpperCase(),
        newRole: newRole.toUpperCase(),
      }),
      actionLabel: t('Chuyển thành {role}', { role: newRole.toUpperCase() }),
      actionType: newRole === 'user' ? 'danger' : 'primary',
      onConfirm: async () => {
        try {
          setIsSubmittingAction(true);
          await adminApi.setUserRole(targetUser.id, newRole);
          showToast(t('Đã đổi vai trò của {email} thành {role}', { email: targetUser.email, role: newRole.toUpperCase() }));
          fetchUsers();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err) {
          showToast(errorMessage(err, t('Thao tác thất bại')), 'error');
        } finally {
          setIsSubmittingAction(false);
        }
      },
    });
  };

  // Handle Delete User
  const handleDeleteUser = (targetUser: AdminUserItem) => {
    setConfirmModal({
      isOpen: true,
      title: t('Xác nhận xóa tài khoản'),
      message: t('Xóa vĩnh viễn tài khoản "{name}" ({email}) cùng toàn bộ dữ liệu học của họ: từ vựng, ghi chú, tiến độ, lộ trình, ảnh đại diện. Không thể khôi phục. Nếu chỉ muốn chặn đăng nhập, hãy dùng nút Khóa.', { name: targetUser.name, email: targetUser.email }),
      actionLabel: t('Xóa vĩnh viễn'),
      actionType: 'danger',
      onConfirm: async () => {
        try {
          setIsSubmittingAction(true);
          const res = await adminApi.deleteUser(targetUser.id);
          showToast(res.message || t('Đã xóa tài khoản {email}', { email: targetUser.email }));
          fetchUsers();
          fetchStats();
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        } catch (err) {
          showToast(errorMessage(err, t('Không thể xóa tài khoản')), 'error');
        } finally {
          setIsSubmittingAction(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-up">
      {/* Toast Banner */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl text-xs md:text-sm font-bold flex items-center gap-2 animate-bounce-short ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white shadow-emerald-500/20'
              : 'bg-rose-600 text-white shadow-rose-500/20'
          }`}
        >
          <span>{toast.type === 'success' ? '✓' : '⚠️'}</span>
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-[var(--text-primary)] flex items-center gap-2">
            <span>🛡️ {t('Trung tâm Quản trị (Admin Portal)')}</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              Admin: {user?.email}
            </span>
          </h1>
          <p className="text-xs md:text-sm text-[var(--text-secondary)] mt-0.5">
            {t('Quản lý tài khoản người dùng, nội dung bài học và giám sát an toàn hệ thống.')}
          </p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[var(--bg-subtle)] border border-[var(--border)] rounded-2xl w-full sm:w-fit overflow-x-auto no-scrollbar">
        {([
          { id: 'overview', label: 'Tổng quan', icon: '📊' },
          { id: 'study', label: 'Thời gian học', icon: '⏱️' },
          { id: 'users', label: 'Tài khoản', icon: '👥' },
          { id: 'content', label: 'Bài nghe · nói · giao tiếp', icon: '🎧' },
          { id: 'themes', label: 'Giao diện Lễ hội 2027', icon: '🎨' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{t(tab.label)}</span>
          </button>
        ))}
      </div>

      {/* ========================================================
          SUB-TAB 1: TỔNG QUAN (OVERVIEW & STATS)
         ======================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {statsLoading ? (
            <div className="p-12 text-center bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl space-y-2">
              <span className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin inline-block" />
              <p className="text-xs text-[var(--text-muted)]">{t('Đang tải số liệu thống kê...')}</p>
            </div>
          ) : stats ? (
            <>
              {/* KPI Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border)] shadow-sm text-center">
                  <div className="text-[11px] font-bold text-[var(--text-muted)] uppercase">{t('Tổng tài khoản')}</div>
                  <div className="text-2xl md:text-3xl font-black text-blue-600 mt-1">{stats.totalUsers}</div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('Người học đăng ký')}</div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border)] shadow-sm text-center">
                  <div className="text-[11px] font-bold text-rose-500 uppercase">{t('Tài khoản bị khóa')}</div>
                  <div className="text-2xl md:text-3xl font-black text-rose-600 mt-1">{stats.totalLockedUsers}</div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{t('Đã thu hồi phiên')}</div>
                </div>
              </div>

              <PresenceRoster />
            </>
          ) : null}
        </div>
      )}

      {/* ========================================================
          SUB-TAB 2: QUẢN LÝ TÀI KHOẢN (USER MANAGEMENT)
         ======================================================== */}
      {activeTab === 'users' && (
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 md:p-5 space-y-4 shadow-sm">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {/* Search */}
            <div className="sm:col-span-2 relative">
              <span className="absolute left-3 top-2.5 text-xs text-[var(--text-muted)]">🔍</span>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUsersPage(1);
                }}
                placeholder={t('Tìm kiếm theo họ tên hoặc email...')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Role Filter */}
            <div>
              <Select
                value={userRoleFilter}
                onChange={(val) => {
                  setUserRoleFilter(val);
                  setUsersPage(1);
                }}
                options={[
                  { value: 'all', label: t('Tất cả vai trò') },
                  { value: 'admin', label: t('Quản trị viên (ADMIN)') },
                  { value: 'user', label: t('Người dùng (USER)') },
                ]}
                className="w-full text-xs md:text-sm font-medium"
              />
            </div>

            {/* Status Filter */}
            <div>
              <Select
                value={userStatusFilter}
                onChange={(val) => {
                  setUserStatusFilter(val);
                  setUsersPage(1);
                }}
                options={[
                  { value: 'all', label: t('Tất cả trạng thái') },
                  { value: 'active', label: t('Hoạt động bình thường') },
                  { value: 'locked', label: t('Bị khóa (Locked)') },
                ]}
                className="w-full text-xs md:text-sm font-medium"
              />
            </div>
          </div>

          {/* User Table */}
          {usersLoading ? (
            <div className="p-8 text-center space-y-2">
              <span className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin inline-block" />
              <p className="text-xs text-[var(--text-muted)]">{t('Đang tải danh sách tài khoản...')}</p>
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              {t('Không tìm thấy tài khoản nào phù hợp với bộ lọc.')}
            </div>
          ) : (
            <div className="overflow-x-auto border border-[var(--border)] rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-bold border-b border-[var(--border)]">
                  <tr>
                    <th className="p-3 w-12 text-center">{t('STT')}</th>
                    <th className="p-3 min-w-[160px]">{t('Họ và Tên')}</th>
                    <th className="p-3 min-w-[180px]">Email</th>
                    <th className="p-3 min-w-[100px]">{t('Vai trò')}</th>
                    <th className="p-3 min-w-[110px]">{t('Trạng thái')}</th>
                    <th className="p-3 min-w-[120px]">{t('Ngày tạo')}</th>
                    <th className="p-3 min-w-[140px] text-center">{t('Thao tác')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {users.map((u, i) => (
                    <tr key={u.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                      <td className="p-3 text-center text-[var(--text-muted)] font-mono">
                        {(usersPage - 1) * USERS_PER_PAGE + i + 1}
                      </td>
                      <td className="p-3 font-bold text-[var(--text-primary)]">
                        {u.name}
                      </td>
                      <td className="p-3 text-[var(--text-secondary)] font-medium">
                        {u.email}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.role === 'admin'
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                          }`}
                        >
                          {u.role.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 w-fit ${
                            u.isLocked
                              ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${u.isLocked ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                          <span>{u.isLocked ? t('Bị khóa') : t('Hoạt động')}</span>
                        </span>
                      </td>
                      <td className="p-3 text-[var(--text-muted)] whitespace-nowrap">
                        {new Date(u.createdAt).toLocaleDateString(UI_LOCALE[currentLanguage])}
                      </td>
                      <td className="p-3 text-center">
                        {user?.id === u.id ? (
                          <span className="text-[11px] font-semibold text-[var(--text-muted)]">{t('Tài khoản của bạn')}</span>
                        ) : (
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Toggle Lock Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleLock(u)}
                            className={`w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg transition-all focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${
                              u.isLocked
                                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-600'
                            }`}
                            title={u.isLocked ? t('Mở khóa tài khoản') : t('Khóa tài khoản')}
                            aria-label={u.isLocked ? t('Mở khóa {email}', { email: u.email }) : t('Khóa {email}', { email: u.email })}
                          >
                            {u.isLocked ? <LockOpen className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
                          </button>

                          {/* Change Role Button */}
                          <button
                            type="button"
                            onClick={() => handleChangeRole(u)}
                            className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg transition-all focus-visible:outline-2 focus-visible:outline-[var(--brand)] bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            title={u.role === 'admin' ? t('Hạ quyền xuống USER') : t('Nâng lên ADMIN')}
                            aria-label={u.role === 'admin' ? t('Hạ quyền {email} xuống USER', { email: u.email }) : t('Nâng {email} lên ADMIN', { email: u.email })}
                          >
                            {u.role === 'admin' ? <ShieldMinus className="h-4 w-4" aria-hidden="true" /> : <ShieldPlus className="h-4 w-4" aria-hidden="true" />}
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-lg transition-all focus-visible:outline-2 focus-visible:outline-[var(--brand)] border border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                            title={t('Xóa vĩnh viễn tài khoản và dữ liệu của họ')}
                            aria-label={t('Xóa {email}', { email: u.email })}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs text-[var(--text-secondary)]">
            <div>
              {t('Tổng số:')} <strong>{usersTotal}</strong> {t('tài khoản')}
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={usersPage <= 1}
                onClick={() => setUsersPage((p) => Math.max(p - 1, 1))}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 font-semibold"
              >
                {t('← Trước')}
              </button>
              <span className="font-bold">
                {t('Trang {page} / {total}', { page: usersPage, total: usersTotalPages || 1 })}
              </span>
              <button
                disabled={usersPage >= usersTotalPages}
                onClick={() => setUsersPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 font-semibold"
              >
                {t('Sau →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          SUB-TAB 5: GIAO DIỆN CHỦ ĐỀ & LỄ HỘI 2027
         ======================================================== */}
      {activeTab === 'content' && <AdminContentManager />}

      {activeTab === 'themes' && <AdminThemeManager />}
      {activeTab === 'study' && <AdminStudyTable />}

      {/* ========================================================
          CONFIRMATION MODAL
         ======================================================== */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-md shadow-2xl p-5 md:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">⚠️</span>
              <h3 className="font-bold text-sm md:text-base text-[var(--text-primary)]">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs md:text-sm text-[var(--text-secondary)] leading-relaxed">
              {confirmModal.message}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                disabled={isSubmittingAction}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                {t('Hủy bỏ')}
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                disabled={isSubmittingAction}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-md transition-all flex items-center gap-2 ${
                  confirmModal.actionType === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/20'
                    : 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
                }`}
              >
                {isSubmittingAction ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>{t('Đang xử lý...')}</span>
                  </>
                ) : (
                  confirmModal.actionLabel
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
