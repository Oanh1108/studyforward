"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronLeft, ChevronRight, Compass, Download, Headphones, Globe, ListVideo, Lock, MoreVertical, Loader2, Pencil, Play, Plus, RefreshCw, Search, Target, Trash2, Users, Video, X } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { byTest, isAutoCover, isOwnUpload, kindOf, partLabel, yearOf, type CourseVideo, type VideoKind } from '@/lib/courses/videos';
import { useAuth } from '@/lib/authContext';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { errorMessage } from '@/lib/errors';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { VideoFormModal } from './VideoFormModal';
import { VideoFilters } from './Playlists';
import { PlaylistAccessModal } from './PlaylistAccessModal';
import { BulkAccessModal } from './BulkAccessModal';
import { toast } from '@/lib/toastStore';

const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
/** The video named in the address (/courses?video=12), if any. */
const videoInAddress = () => {
  const id = Number(new URLSearchParams(window.location.search).get('video'));
  return Number.isInteger(id) && id > 0 ? id : null;
};
/** Prefer real YouTube thumbnail over auto-generated gradient slides when a video has a youtubeId. */
const thumbOf = (v: CourseVideo) => {
  if (v.coverUrl && (!v.youtubeId || !isAutoCover(v.coverUrl))) return v.coverUrl;
  if (v.youtubeId) return `https://img.youtube.com/vi/${v.youtubeId}/mqdefault.jpg`;
  return v.coverUrl || '';
};
const menuItem = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold data-[focus]:bg-[var(--bg-subtle)] cursor-pointer';

export function ToeicVideoCourse({
  onBackToLevels,
  modeSwitcher,
}: {
  onBackToLevels?: () => void;
  modeSwitcher?: React.ReactNode;
}) {
  const { isAdmin } = useAuth();
  const [videos, setVideos] = useState<CourseVideo[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<VideoKind>('test');
  const [part, setPart] = useState<number | 'all'>('all');
  const [playlist, setPlaylist] = useState<string | null>(null);
  const [year, setYear] = useState<string | null>(null);
  // null: the grid of videos; else the one playing. It lives in the address, so Back and reload work.
  const [watchId, setWatchId] = useState<number | null>(null);
  // the test whose access is being edited
  const [granting, setGranting] = useState<string | null>(null);
  // choosing several tests to change their access together
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkAccount, setBulkAccount] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editing, setEditing] = useState<CourseVideo | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CourseVideo | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'browse' | 'studio'>('browse');
  const [navTab, setNavTab] = useState<'home' | 'test' | 'theory' | 'watched'>('home');
  const [unwatchedOnly, setUnwatchedOnly] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setVideos(await courseVideosApi.list());
    } catch {
      setLoadError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const every = videos ?? [];
  const all =
    navTab === 'home'
      ? every
      : navTab === 'watched'
        ? every.filter((v) => v.watched)
        : every.filter((v) => kindOf(v) === navTab);
  // a playlist is the videos of one test; one whose last video was removed falls back to everything
  const selectedYear = all.some((v) => yearOf(v.testName) === year) ? year : null;
  const inYear = selectedYear === null ? all : all.filter((v) => yearOf(v.testName) === selectedYear);
  const selected = inYear.some((v) => v.testName === playlist) ? playlist : null;
  const inPlaylist = selected === null ? inYear : inYear.filter((v) => v.testName === selected);
  const byPart = part === 'all' ? inPlaylist : inPlaylist.filter((v) => v.part === part);
  const byWatch = unwatchedOnly ? byPart.filter((v) => !v.watched) : byPart;
  const q = search.trim().toLowerCase();
  const shown = q
    ? byWatch.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.testName.toLowerCase().includes(q) ||
          partLabel(v.part, kindOf(v)).toLowerCase().includes(q),
      )
    : byWatch;
  const watching = watchId !== null && (videos === null || every.some((v) => v.id === watchId));
  // a link or a reload may name a video of the other tab
  useEffect(() => {
    const named = videos?.find((v) => v.id === watchId);
    if (named) setKind(kindOf(named));
  }, [videos, watchId]);
  const chooseNav = (next: 'home' | 'test' | 'theory' | 'watched') => {
    setNavTab(next);
    if (next === 'test' || next === 'theory') setKind(next);
    setPart('all');
    setPlaylist(null);
    setYear(null);
    setUnwatchedOnly(false);
    setViewMode('browse');
  };
  const active = shown.find((v) => v.id === watchId) ?? shown[0];
  const position = active ? shown.indexOf(active) : -1;
  const parts = [...new Set(inPlaylist.map((v) => v.part))].sort((a, b) => a - b);

  useEffect(() => {
    const read = () => setWatchId(videoInAddress());
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  const openVideo = (id: number) => {
    window.history.pushState({ fromGrid: true }, '', `/courses?video=${id}`);
    setWatchId(id);
    window.scrollTo(0, 0);
  };
  const switchVideo = (id: number) => {
    window.history.replaceState(window.history.state, '', `/courses?video=${id}`);
    setWatchId(id);
  };
  const toGrid = () => {
    if (window.history.state?.fromGrid) return window.history.back();
    window.history.replaceState(null, '', '/courses');
    setWatchId(null);
  };

  const setWatched = async (video: CourseVideo, watched: boolean) => {
    const apply = (value: boolean) => setVideos((list) => list?.map((v) => (v.id === video.id ? { ...v, watched: value } : v)) ?? list);
    setError(null);
    apply(watched);
    try {
      await courseVideosApi.setWatched(video.id, watched);
    } catch {
      apply(!watched);
      setError('Chưa lưu được trạng thái đã xem. Kiểm tra mạng rồi thử lại.');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await courseVideosApi.remove(deleting.id);
      for (const url of [deleting.fileUrl, deleting.coverUrl]) if (url && isOwnUpload(url)) courseVideosApi.deleteUpload(url);
      setVideos((list) => list?.filter((v) => v.id !== deleting.id) ?? list);
      setDeleting(null);
    } catch (err) {
      setError(errorMessage(err, 'Không xóa được video.'));
      setDeleting(null);
    } finally {
      setBusyDelete(false);
    }
  };

  const addButton = (
    <button type="button" onClick={() => setEditing('new')} className={primaryButton}>
      <Plus className="h-4 w-4" aria-hidden="true" /> Thêm video
    </button>
  );

  const adminActions = (v: CourseVideo) =>
    isAdmin && (
      <Menu>
        <MenuButton aria-label={`Thao tác với ${v.title}`} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer ${focusRing}`}>
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </MenuButton>
        <MenuItems anchor="bottom end" className="z-50 w-40 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-lg focus:outline-none">
          <MenuItem>
            <button type="button" onClick={() => setEditing(v)} className={`${menuItem} text-[var(--text-primary)]`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Sửa
            </button>
          </MenuItem>
          {v.fileUrl && (
            <MenuItem>
              {/* the storage serves an uploaded file as a download when asked with ?download=1 */}
              <a href={isOwnUpload(v.fileUrl) ? `${v.fileUrl}?download=1` : v.fileUrl} target="_blank" rel="noopener noreferrer" className={`${menuItem} text-[var(--text-primary)]`}>
                <Download className="h-4 w-4" aria-hidden="true" /> Tải xuống
              </a>
            </MenuItem>
          )}
          <MenuItem>
            <button type="button" onClick={() => setDeleting(v)} className={`${menuItem} text-rose-600 dark:text-rose-400`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Xóa
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
    );

  /** Makes every chosen test public or private (user 0 is every account), then reloads what each shows. */
  const changeAccess = async (userId: number, allowed: boolean, done: string) => {
    if (picked.size === 0) return;
    setBulkBusy(true);
    try {
      const res = await courseVideosApi.setPlaylistAccessMany([...picked], userId, allowed);
      toast.success(`${done} ${res.count} đề`);
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Chưa đổi được quyền. Thử lại.'));
    } finally {
      setBulkBusy(false);
    }
  };

  const accessControl = (testName: string, isPublic: boolean) => (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
        {isPublic ? <Globe className="h-4 w-4 text-emerald-500" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
        {isPublic ? 'Công khai' : 'Riêng tư'}
      </span>
      <button type="button" onClick={() => setGranting(testName)} aria-label={`Cấp quyền xem ${testName}`} className={`${quietButton} !min-h-9`}>
        <Users className="h-4 w-4" aria-hidden="true" /> Cấp quyền
      </button>
    </div>
  );

  const filters = (stacked: boolean) => (
    <VideoFilters
      kind={kind}
      videos={all}
      year={selectedYear}
      onYear={(y) => { setYear(y); setPlaylist(null); setPart('all'); }}
      selected={selected}
      onSelect={(name) => { setPlaylist(name); setPart('all'); }}
      parts={parts}
      part={part}
      onPart={setPart}
      stacked={stacked}
    >
      {/* in the grid every test has its own control in its heading */}
      {stacked && isAdmin && selected !== null && accessControl(selected, !!inPlaylist[0]?.isPublic)}
    </VideoFilters>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {watching && (
            <button
              type="button"
              onClick={toGrid}
              aria-label="Quay lại danh sách video"
              title="Quay lại danh sách video"
              className="-ml-2 inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại</span>
            </button>
          )}

          {!watching && every.length > 0 && (
            <div role="tablist" aria-label="Phân loại video" className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1">
              {(
                [
                  { id: 'home', label: 'Tất cả' },
                  { id: 'test', label: 'Chữa đề' },
                  { id: 'theory', label: 'Lý thuyết' },
                  { id: 'watched', label: 'Đã xem' },
                ] as const
              ).map(({ id, label }) => {
                const activeTab = viewMode === 'browse' && navTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab}
                    onClick={() => chooseNav(id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      activeTab
                        ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!watching && every.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm video, đề..."
                aria-label="Tìm kiếm video"
                className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--bg-card)] pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          {modeSwitcher}
          {isAdmin && every.length > 0 && !watching && (
            <>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'studio' ? 'browse' : 'studio')}
                aria-pressed={viewMode === 'studio'}
                className={`${quietButton} !min-h-10 ${viewMode === 'studio' ? '!border-[var(--brand)] !bg-[var(--brand-light)] !text-[var(--brand-text)]' : ''}`}
              >
                <ListVideo className="h-4 w-4" aria-hidden="true" /> Studio
              </button>
              {viewMode === 'browse' && (
                <button
                  type="button"
                  onClick={() => { setPicking((on) => !on); setPicked(new Set()); }}
                  aria-pressed={picking}
                  className={`${quietButton} !min-h-10 ${picking ? '!border-[var(--brand)] !text-[var(--brand-text)]' : ''}`}
                >
                  <Users className="h-4 w-4" aria-hidden="true" /> {picking ? 'Xong' : 'Cấp quyền'}
                </button>
              )}
            </>
          )}
          {isAdmin && every.length > 0 && (
            <button type="button" onClick={() => setEditing('new')} className={`${primaryButton} !min-h-10`}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm video
            </button>
          )}
        </div>
      </header>

      {error && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">{error}</p>}

      {loadError ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được danh sách video. Kiểm tra mạng rồi thử lại.</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> Thử lại</button>
        </div>
      ) : videos === null ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : every.length === 0 ? (
        <div className={`${card} p-6 md:p-8 space-y-6`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-[var(--brand)] flex items-center justify-center shrink-0">
                <Video className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Luyện sửa đề TOEIC thực chiến
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  {isAdmin
                    ? 'Chưa có video nào — hãy thêm video đầu tiên bằng link YouTube hoặc tải file từ máy.'
                    : 'Tài khoản của bạn chưa được cấp quyền xem video nào, hoặc kho video đang được cập nhật. Liên hệ quản trị viên để được cấp quyền; trong lúc đó bạn vẫn luyện được các kỹ năng bên dưới.'}
                </p>
              </div>
            </div>

            {isAdmin && <div className="shrink-0">{addButton}</div>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[var(--border)]">
            <Link
              href="/dictation"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-3">
                  <Headphones className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Nghe chép đề TOEIC</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Luyện nghe Part 1–4 từng câu kèm đáp án chuẩn.
                </div>
              </div>
              <span className="text-xs font-bold text-[var(--brand-text)] inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Luyện ngay <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              href="/vocabulary"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Từ vựng TOEIC</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Tích lũy bộ từ vựng cốt lõi hay gặp trong đề thi.
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Mở kho từ <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            {onBackToLevels && (
              <button
                type="button"
                onClick={onBackToLevels}
                className="group text-left p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div>
                  <span className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                    <Compass className="w-4 h-4" />
                  </span>
                  <div className="font-bold text-sm text-[var(--text-primary)]">Bài học theo cấp độ</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">
                    Củng cố ngữ pháp & chiến thuật làm bài từ A1–B2.
                  </div>
                </div>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                  Xem khóa học <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            )}

            <Link
              href="/placement-test"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                  <Target className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Kiểm tra năng lực</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Đo trình độ hiện tại để đặt mục tiêu điểm số.
                </div>
              </div>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Làm test ngay <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        </div>
      ) : !watching ? (
        <div className="space-y-4">
          {/* Clean single-row filter bar: Playlist & Part dropdowns + Unwatched toggle */}
          {all.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {filters(false)}
              <button
                type="button"
                aria-pressed={unwatchedOnly}
                onClick={() => setUnwatchedOnly((u) => !u)}
                className={`min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                  unwatchedOnly
                    ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]'
                    : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Chưa xem
              </button>
              {isAdmin && selected !== null && accessControl(selected, !!inPlaylist[0]?.isPublic)}
            </div>
          )}

          {isAdmin && (picking || viewMode === 'studio') && (
              <div className={`${card} sticky top-2 z-10 flex flex-wrap items-center gap-2 p-3`} role="region" aria-label="Đổi quyền nhiều đề">
                <span className="text-sm font-bold text-[var(--text-primary)]">{picked.size} đề đã chọn</span>
                <button type="button" className={`${quietButton} !min-h-9`} onClick={() => setPicked(new Set(byTest(shown).map((g) => g.testName)))}>Chọn tất cả ({byTest(shown).length})</button>
                <button type="button" className={`${quietButton} !min-h-9`} disabled={picked.size === 0} onClick={() => setPicked(new Set())}>Bỏ chọn</button>
                <span className="mx-1 hidden h-5 w-px bg-[var(--border)] sm:block" aria-hidden="true" />
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={`${quietButton} !min-h-9`} onClick={() => changeAccess(0, true, 'Đã công khai')}>
                  <Globe className="h-4 w-4 text-emerald-500" aria-hidden="true" /> Công khai
                </button>
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={`${quietButton} !min-h-9`} onClick={() => changeAccess(0, false, 'Đã chuyển sang riêng tư')}>
                  <Lock className="h-4 w-4" aria-hidden="true" /> Riêng tư
                </button>
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={primaryButton} onClick={() => setBulkAccount(true)}>
                  <Users className="h-4 w-4" aria-hidden="true" /> Cấp cho tài khoản…
                </button>
                {bulkBusy && <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" aria-label="Đang lưu" />}
              </div>
            )}

            {shown.length === 0 ? (
              <p className={`${card} p-10 text-center text-sm text-[var(--text-secondary)]`}>
                {every.length > 0 ? 'Không tìm thấy video phù hợp.' : 'Chưa có video nào.'}
              </p>
            ) : viewMode === 'studio' && isAdmin ? (
              /* YouTube Studio-style Management Table */
              <div className={`${card} overflow-hidden`}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label="Chọn tất cả đề"
                            checked={byTest(shown).length > 0 && byTest(shown).every((g) => picked.has(g.testName))}
                            onChange={(e) => setPicked(e.target.checked ? new Set(byTest(shown).map((g) => g.testName)) : new Set())}
                            className="h-4 w-4 accent-[var(--brand)]"
                          />
                        </th>
                        <th className="px-3 py-3">Video</th>
                        <th className="px-3 py-3">Danh sách phát</th>
                        <th className="px-3 py-3">Part</th>
                        <th className="px-3 py-3">Chế độ hiển thị</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {shown.map((v) => (
                        <tr key={v.id} className="group hover:bg-[var(--bg-subtle)]/60">
                          <td className="px-4 py-3 align-middle">
                            <input
                              type="checkbox"
                              aria-label={`Chọn đề ${v.testName}`}
                              checked={picked.has(v.testName)}
                              onChange={(e) =>
                                setPicked((now) => {
                                  const next = new Set(now);
                                  if (e.target.checked) next.add(v.testName);
                                  else next.delete(v.testName);
                                  return next;
                                })
                              }
                              className="h-4 w-4 accent-[var(--brand)]"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openVideo(v.id)}
                                className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-muted)] cursor-pointer"
                              >
                                {thumbOf(v) ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={thumbOf(v)} alt="" loading="lazy" className="h-full w-full object-cover" />
                                ) : (
                                  <Play className="mx-auto h-5 w-5 text-[var(--brand)]" />
                                )}
                              </button>
                              <div className="min-w-0">
                                <button type="button" onClick={() => openVideo(v.id)} className="line-clamp-1 text-left font-bold text-[var(--text-primary)] hover:text-[var(--brand-text)] cursor-pointer">
                                  {v.title}
                                </button>
                                <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                                  {v.description || (v.youtubeId ? `YouTube · ${v.youtubeId}` : 'Video tải lên')}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold text-[var(--text-secondary)]">{v.testName}</td>
                          <td className="px-3 py-3">
                            <span className="inline-flex rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-bold text-[var(--text-secondary)]">
                              {partLabel(v.part, kindOf(v))}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              type="button"
                              onClick={() => setGranting(v.testName)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--brand)] cursor-pointer"
                            >
                              {v.isPublic ? <Globe className="h-3.5 w-3.5 text-emerald-500" /> : <Lock className="h-3.5 w-3.5" />}
                              {v.isPublic ? 'Công khai' : 'Riêng tư'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => openVideo(v.id)} title="Xem" aria-label={`Xem ${v.title}`} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer">
                                <Play className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => setEditing(v)} title="Sửa" aria-label={`Sửa ${v.title}`} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer">
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => setDeleting(v)} title="Xóa" aria-label={`Xóa ${v.title}`} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Playlist banner when a specific playlist is selected from the left sidebar */}
                {selected !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <h2 className="text-base font-extrabold text-[var(--text-primary)]">{selected}</h2>
                      <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        đã xem {inPlaylist.filter((v) => v.watched).length}/{inPlaylist.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && accessControl(selected, !!inPlaylist[0]?.isPublic)}
                      <button type="button" onClick={() => setPlaylist(null)} className="text-xs font-bold text-[var(--brand-text)] hover:underline cursor-pointer">
                        Xem tất cả
                      </button>
                    </div>
                  </div>
                )}

                {/* Continuous YouTube Home Grid (4 cols on xl) */}
                <ul className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {shown.map((v) => {
                    const thumb = thumbOf(v);
                    return (
                    <li key={v.id} className="min-w-0">
                      <button type="button" onClick={() => openVideo(v.id)} className={`group block w-full rounded-xl text-left cursor-pointer ${focusRing}`}>
                        <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border)]/80 bg-[var(--bg-muted)] shadow-2xs transition-all duration-200 group-hover:rounded-lg group-hover:shadow-md">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />
                          ) : (
                            <Play className="h-10 w-10 text-[var(--brand)]" aria-hidden="true" />
                          )}
                          {v.watched && (
                            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-emerald-600/95 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                              <Check className="h-3 w-3" aria-hidden="true" /> Đã xem
                            </span>
                          )}
                        </span>
                      </button>
                      <div className="mt-2.5 flex items-start justify-between gap-2">
                        <button type="button" onClick={() => openVideo(v.id)} className="flex min-w-0 flex-1 items-start text-left cursor-pointer">
                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="line-clamp-2 block text-sm font-bold leading-snug text-[var(--text-primary)]">{v.title}</span>
                            <span className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              {v.part > 0 && (
                                <span className="inline-flex items-center rounded-md bg-[var(--brand-light)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--brand-text)]">
                                  {partLabel(v.part, kindOf(v))}
                                </span>
                              )}
                              <span className="truncate">
                                {v.testName}{v.watched ? ' · Đã xem' : ''}
                              </span>
                            </span>
                          </span>
                        </button>
                        {adminActions(v)}
                      </div>
                    </li>
                    );
                  })}
                </ul>
              </div>
            )}
        </div>
      ) : (
        /* YouTube-style Watch Layout: 16:9 theater player + description box on left, thumbnail playlist on right */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <section aria-label="Trình phát" className="min-w-0 space-y-3">
            {active ? (
              <>
                <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
                  <div className="mx-auto aspect-video w-full lg:max-w-[calc((100dvh-16rem)*16/9)]">
                    {active.youtubeId ? (
                      <iframe
                        key={active.id}
                        src={`https://www.youtube-nocookie.com/embed/${active.youtubeId}?rel=0`}
                        title={active.title}
                        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <video key={active.id} src={active.fileUrl!} poster={active.coverUrl || undefined} controls controlsList={isAdmin ? undefined : 'nodownload'} disablePictureInPicture={!isAdmin} onContextMenu={isAdmin ? undefined : (e) => e.preventDefault()} playsInline preload="metadata" onEnded={() => !active.watched && setWatched(active, true)} className="h-full w-full">
                        Trình duyệt này không phát được video.
                      </video>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <h2 className="text-lg font-extrabold leading-snug text-[var(--text-primary)]">{active.title}</h2>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-light)] text-xs font-black text-[var(--brand-text)]">
                        {active.part > 0 ? `P${active.part}` : 'TV'}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">{active.testName}</p>
                        <p className="text-xs text-[var(--text-muted)]">{partLabel(active.part, kind)}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" aria-pressed={active.watched} onClick={() => setWatched(active, !active.watched)} className={`${quietButton} !min-h-9 !text-xs ${active.watched ? '!border-emerald-400 !text-emerald-700 dark:!text-emerald-300' : ''}`}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {active.watched ? 'Đã xem' : 'Đánh dấu đã xem'}
                      </button>
                      <button type="button" disabled={position <= 0} onClick={() => switchVideo(shown[position - 1].id)} className={`${quietButton} !min-h-9 !text-xs`}>
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Trước
                      </button>
                      <button type="button" disabled={position >= shown.length - 1} onClick={() => switchVideo(shown[position + 1].id)} className={`${primaryButton} !min-h-9 !text-xs`}>
                        Tiếp theo <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {active.description && (
                    <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                      {active.description}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className={`${card} p-10 text-center text-sm text-[var(--text-secondary)]`}>Chưa có video cho phần này.</p>
            )}
          </section>

          <aside aria-label="Danh sách video" className={`${card} flex min-w-0 flex-col gap-3 p-4 lg:max-h-[calc(100dvh-10rem)]`}>
            {filters(true)}
            <div className="max-h-[32rem] min-h-24 space-y-4 overflow-y-auto pr-1 lg:max-h-none lg:flex-1">
              {byTest(shown).map((group) => (
                <div key={group.testName}>
                  <p className="mb-2 flex justify-between text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    {group.testName} <span>{group.videos.filter((v) => v.watched).length}/{group.videos.length}</span>
                  </p>
                  <ul className="space-y-2">
                    {group.videos.map((v) => (
                      <li key={v.id} className={`flex items-center gap-1 rounded-xl p-1 transition-colors ${v.id === active?.id ? 'bg-[var(--brand-light)]' : 'hover:bg-[var(--bg-subtle)]'}`}>
                        <button type="button" onClick={() => switchVideo(v.id)} aria-current={v.id === active?.id} className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left cursor-pointer ${focusRing}`}>
                          <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg border border-[var(--border)]/80 bg-[var(--bg-muted)]">
                            {thumbOf(v) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={thumbOf(v)} alt="" loading="lazy" className="h-full w-full object-cover" />
                            ) : (
                              <Play className="mx-auto mt-3 h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                            )}
                            {v.watched && (
                              <span className="absolute left-1 top-1 rounded bg-emerald-600 px-1 py-0.5 text-[9px] font-bold text-white">
                                ✓
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 block text-xs font-bold leading-snug text-[var(--text-primary)]">{v.title}</span>
                            <span className="mt-0.5 block text-[11px] font-medium text-[var(--text-muted)]">{partLabel(v.part, kind)}</span>
                          </span>
                        </button>
                        {adminActions(v)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {bulkAccount && <BulkAccessModal testNames={[...picked]} onClose={() => setBulkAccount(false)} />}
      {granting !== null && <PlaylistAccessModal testName={granting} onClose={() => { setGranting(null); load(); }} />}

      {editing && (
        <VideoFormModal
          video={editing === 'new' ? null : editing}
          defaultKind={kind}
          defaultTestName={selected ?? (watching ? active?.testName : '') ?? ''}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            setKind(kindOf(saved));
            setPart('all');
            setPlaylist(null);
            setYear(null);
            if (watching) toGrid();
            load();
          }}
        />
      )}

      <AlertDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Xóa video?"
        description={deleting ? <span>Video &quot;{deleting.title}&quot; sẽ bị gỡ khỏi danh sách.</span> : null}
        cancelText="Hủy"
        confirmText="Xóa"
        isProcessing={busyDelete}
      />
    </div>
  );
}
