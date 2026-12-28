"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Compass, Download, Headphones, Globe, ListVideo, Lock, MoreVertical, Loader2, Pencil, Play, Plus, RefreshCw, Search, SlidersHorizontal, Target, Trash2, Users, Video, X } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { byTest, inTestOrder, isAutoCover, isOwnUpload, isTopic, kindOf, partLabel, testHeading, toContinue, yearOf, type CourseVideo, type VideoKind } from '@/lib/courses/videos';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { errorMessage } from '@/lib/errors';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { VideoFormModal } from './VideoFormModal';
import { VideoFilters } from './Playlists';
import { PlaylistAccessModal } from './PlaylistAccessModal';
import { BulkAccessModal } from './BulkAccessModal';
import { toast } from '@/lib/toastStore';
import { Cover } from './VideoCard';
import { Select } from '@/components/ui/Select';
import { ContinueCard, VideoGrid } from './TestCards';
import { LengthFiller } from './LengthFiller';
import { LessonPlayer, type Progress } from './LessonPlayer';

const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
/** A secondary action that still reads as a button on a busy background. */
const strongQuiet = '!min-h-10 !text-sm !border-[var(--text-muted)] !bg-[var(--bg-card)] !text-[var(--text-primary)] hover:!bg-[var(--bg-subtle)] disabled:!border-[var(--border)]';
/** The video named in the address (/courses?video=12), if any. */
const videoInAddress = () => {
  const id = Number(new URLSearchParams(window.location.search).get('video'));
  return Number.isInteger(id) && id > 0 ? id : null;
};
/** The picture the form shows for a video: its saved cover, else the YouTube video's own picture (hq: every video has one). */
const thumbOf = (v: CourseVideo) => v.coverUrl || (v.youtubeId ? `https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg` : '');
const fallbackThumb = (v: CourseVideo, e: React.SyntheticEvent<HTMLImageElement>) => {
  if (!v.youtubeId) return;
  const hq = `https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`;
  if (e.currentTarget.src !== hq) e.currentTarget.src = hq;
};
const menuItem = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold data-[focus]:bg-[var(--bg-subtle)] cursor-pointer';

export function ToeicVideoCourse({
  onBackToLevels,
  modeSwitcher,
}: {
  onBackToLevels?: () => void;
  modeSwitcher?: React.ReactNode;
}) {
  const { isAdmin, currentLanguage } = useAuth();
  const t = useT();
  const english = currentLanguage === 'en';
  const [videos, setVideos] = useState<CourseVideo[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<VideoKind>('test');
  const [part, setPart] = useState<number | 'all' | 'grammar'>('all');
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onSlash = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!searchInputRef.current) return;
      e.preventDefault();
      searchInputRef.current.focus();
    };
    window.addEventListener('keydown', onSlash);
    return () => window.removeEventListener('keydown', onSlash);
  }, []);
  const [editing, setEditing] = useState<CourseVideo | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CourseVideo | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'browse' | 'studio'>('browse');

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
  const all = every;
  // a playlist is the videos of one test; one whose last video was removed falls back to everything
  const selectedYear = all.some((v) => yearOf(v.testName) === year) ? year : null;
  const inYear = selectedYear === null ? all : all.filter((v) => yearOf(v.testName) === selectedYear);
  const selected = inYear.some((v) => v.testName === playlist) ? playlist : null;
  const inPlaylist = selected === null ? inYear : inYear.filter((v) => v.testName === selected);
  const parts = [...new Set(inPlaylist.map((v) => v.part).filter((p) => p > 0))].sort((a, b) => a - b);
  // offered only where there is something else to tell it apart from
  const hasGrammar = inPlaylist.some(isTopic) && !inPlaylist.every(isTopic);
  const byPart = part === 'all' ? inPlaylist : inPlaylist.filter((v) => (part === 'grammar' ? isTopic(v) : v.part === part));
  const q = search.trim().toLowerCase();
  const found = q
    ? byPart.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.testName.toLowerCase().includes(q) ||
          partLabel(v.part, kindOf(v)).toLowerCase().includes(q),
      )
    : byPart;
  // one order for the grid, the list beside the player and "next video"
  const shown = inTestOrder(found);
  const watching = watchId !== null && (videos === null || every.some((v) => v.id === watchId));
  // a link or a reload may name a video of the other tab
  useEffect(() => {
    const named = videos?.find((v) => v.id === watchId);
    if (named) setKind(kindOf(named));
  }, [videos, watchId]);
  const active = shown.find((v) => v.id === watchId) ?? shown[0];
  const position = active ? shown.indexOf(active) : -1;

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
      // finished videos have no place to go back to (the server forgets it too)
      if (watched) setVideos((list) => list?.map((v) => (v.id === video.id ? { ...v, positionSeconds: 0 } : v)) ?? list);
    } catch {
      apply(!watched);
      setError(t('Chưa lưu được trạng thái đã xem. Kiểm tra mạng rồi thử lại.'));
    }
  };

  /** Keeps the list in step with the player, so the grid is right on the way back. */
  const onProgress = useCallback((id: number, { positionSeconds, durationSeconds, watched }: Progress) => {
    setVideos((list) => list?.map((v) => (v.id !== id ? v : {
      ...v,
      positionSeconds,
      durationSeconds: v.durationSeconds ?? durationSeconds,
      watched: v.watched || watched,
      lastPlayedAt: new Date().toISOString(),
    })) ?? list);
  }, []);
  const thumbnailOf = (v: CourseVideo) => ({ src: thumbOf(v), chosen: !!thumbOf(v), auto: !!v.coverUrl && isAutoCover(v.coverUrl), onError: (e: React.SyntheticEvent<HTMLImageElement>) => fallbackThumb(v, e) });
  // left behind while searching: the results are what was asked for
  // only a video the learner stopped in gets the card on top; otherwise the grid starts at once
  const unfinished = q || viewMode === 'studio' || picking ? undefined : toContinue(shown, 1)[0];
  const onLength = useCallback((id: number, durationSeconds: number) => {
    setVideos((list) => list?.map((v) => (v.id === id ? { ...v, durationSeconds } : v)) ?? list);
  }, []);

  const remove = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await courseVideosApi.remove(deleting.id);
      for (const url of [deleting.fileUrl, deleting.coverUrl]) if (url && isOwnUpload(url)) courseVideosApi.deleteUpload(url);
      setVideos((list) => list?.filter((v) => v.id !== deleting.id) ?? list);
      setDeleting(null);
    } catch (err) {
      setError(errorMessage(err, t('Không xóa được video.')));
      setDeleting(null);
    } finally {
      setBusyDelete(false);
    }
  };

  const isLesson = (g: { videos: CourseVideo[] }) => g.videos.every(isTopic);
  const groups = byTest(shown);
  // the newest year first; a name without a year goes last
  const yearRank = (name: string) => Number(yearOf(name)) || 0;
  const tests = groups.filter((g) => !isLesson(g)).sort((a, b) => yearRank(b.testName) - yearRank(a.testName));
  const lessons = groups.filter(isLesson);

  const addButton = (
    <button type="button" onClick={() => setEditing('new')} className={primaryButton}>
      <Plus className="h-4 w-4" aria-hidden="true" /> {t('Thêm video')}
    </button>
  );

  const adminActions = (v: CourseVideo, onCover = false) =>
    isAdmin && (
      <Menu>
        <MenuButton
          aria-label={t('Thao tác với {title}', { title: v.title })}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer ${
            onCover
              ? 'bg-black/40 text-white hover:bg-black/60 ring-1 ring-white/25'
              : 'text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
          } ${focusRing}`}
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </MenuButton>
        <MenuItems anchor="bottom end" className="z-50 w-40 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-lg focus:outline-none">
          <MenuItem>
            <button type="button" onClick={() => setEditing(v)} className={`${menuItem} text-[var(--text-primary)]`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> {t('Sửa')}
            </button>
          </MenuItem>
          {v.fileUrl && (
            <MenuItem>
              {/* the storage serves an uploaded file as a download when asked with ?download=1 */}
              <a href={isOwnUpload(v.fileUrl) ? `${v.fileUrl}?download=1` : v.fileUrl} target="_blank" rel="noopener noreferrer" className={`${menuItem} text-[var(--text-primary)]`}>
                <Download className="h-4 w-4" aria-hidden="true" /> {t('Tải xuống')}
              </a>
            </MenuItem>
          )}
          <MenuItem>
            <button type="button" onClick={() => setDeleting(v)} className={`${menuItem} text-rose-600 dark:text-rose-400`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> {t('Xóa')}
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
    );

  /** Makes every chosen test public or private (user 0 is every account), then reloads what each shows. */
  const changeAccess = async (userId: number, allowed: boolean, accessType: 'public' | 'private') => {
    if (picked.size === 0) return;
    setBulkBusy(true);
    try {
      const res = await courseVideosApi.setPlaylistAccessMany([...picked], userId, allowed);
      toast.success(accessType === 'public' ? t('Đã công khai {count} đề', { count: res.count }) : t('Đã chuyển sang riêng tư {count} đề', { count: res.count }));
      await load();
    } catch (err) {
      setError(errorMessage(err, t('Chưa đổi được quyền. Thử lại.')));
    } finally {
      setBulkBusy(false);
    }
  };

  const accessControl = (testName: string, isPublic: boolean) => (
    <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
        {isPublic ? <Globe className="h-4 w-4 text-emerald-500" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
        {isPublic ? t('Công khai') : t('Riêng tư')}
      </span>
      <button type="button" onClick={() => setGranting(testName)} aria-label={t('Cấp quyền xem {name}', { name: testName })} className={`${quietButton} !min-h-9`}>
        <Users className="h-4 w-4" aria-hidden="true" /> {t('Cấp quyền')}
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
      stacked={stacked}
    >
      {/* in the grid every test has its own control in its heading */}
      {stacked && isAdmin && selected !== null && accessControl(selected, !!inPlaylist[0]?.isPublic)}
    </VideoFilters>
  );

  return (
    <div className="space-y-4">
      {/* on the list the controls sit on a card with the page's name; beside a playing video they stay bare */}
      <header className={`flex flex-wrap items-center gap-x-3 gap-y-3 ${watching ? 'justify-between' : 'py-1'}`}>
        {!watching && (
          <div className="order-1 flex items-baseline gap-3">
            <h1 className="px-1 text-xl font-black tracking-tight text-[var(--text-primary)] sm:text-2xl">{t('Video bài giảng')}</h1>
          </div>
        )}
        <div className={`flex min-w-0 items-center gap-2 ${watching ? 'flex-wrap' : 'order-3 w-full'}`}>
          {watching ? (
            <button
              type="button"
              onClick={toGrid}
              aria-label={t('Quay lại danh sách video')}
              title={t('Quay lại danh sách video')}
              className="-ml-2 inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('Quay lại')}</span>
            </button>
          ) : (
            all.length > 0 && (
              <div className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5">
                {viewMode !== 'studio' && (parts.length >= 2 || hasGrammar) && (
                  <div role="group" aria-label="Part" className="flex shrink-0 items-center gap-1.5">
                    {[
                      { key: 'all' as const, label: t('Tất cả') },
                      ...(parts.length >= 2 ? parts.map((p) => ({ key: p, label: `Part ${p}` })) : []),
                      ...(hasGrammar ? [{ key: 'grammar' as const, label: t('Ngữ pháp') }] : []),
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        aria-pressed={part === tab.key}
                        onClick={() => setPart(part === tab.key ? 'all' : tab.key)}
                        className={`h-9 shrink-0 cursor-pointer rounded-full border px-3.5 text-sm transition-all ${focusRing} ${
                          part === tab.key
                            ? 'border-transparent bg-[var(--brand)] font-bold text-[var(--on-brand)] shadow-sm'
                            : 'border-[var(--border)]/80 bg-[var(--bg-card)]/90 font-semibold text-[var(--text-secondary)] shadow-2xs hover:border-[var(--brand)]/35 hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  {viewMode !== 'studio' && (search || selectedYear !== null || selected !== null || part !== 'all') && (
                    <button type="button" onClick={() => { setSearch(''); setYear(null); setPlaylist(null); setPart('all'); }} className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)]">
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> {t('Xóa lọc')}
                    </button>
                  )}
                  {every.length > 0 && (
                    <div className="relative w-60 sm:w-72 lg:w-80">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t('Tìm video, bộ đề hoặc ngữ pháp...')}
                        aria-label={t('Tìm kiếm video')}
                        className="h-9 w-full truncate rounded-full border border-[var(--border)]/80 bg-[var(--bg-card)]/90 pl-9 pr-8 text-sm font-medium text-[var(--text-primary)] shadow-2xs placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          aria-label={t('Xóa tìm kiếm')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                  {filters(false)}
                  {isAdmin && every.length > 0 && (
                    <Menu>
                      <MenuButton
                        aria-label={t('Quản lý')}
                        title={t('Quản lý')}
                        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)]/80 bg-[var(--bg-card)]/90 text-[var(--text-secondary)] shadow-2xs transition-all hover:border-[var(--brand)]/35 hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] ${focusRing}`}
                      >
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      </MenuButton>
                      <MenuItems anchor="bottom end" className="z-50 mt-1 w-52 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-1 shadow-lg focus:outline-none">
                        <MenuItem>
                          <button type="button" onClick={() => setEditing('new')} className={`${menuItem} text-[var(--text-primary)]`}>
                            <Plus className="h-4 w-4" aria-hidden="true" /> {t('Thêm video')}
                          </button>
                        </MenuItem>
                        <MenuItem>
                          <button type="button" onClick={() => setViewMode(viewMode === 'studio' ? 'browse' : 'studio')} className={`${menuItem} text-[var(--text-primary)]`}>
                            <ListVideo className="h-4 w-4" aria-hidden="true" /> {viewMode === 'studio' ? t('Thoát Studio') : 'Studio'}
                          </button>
                        </MenuItem>
                        {viewMode === 'browse' && (
                          <MenuItem>
                            <button type="button" onClick={() => { setPicking((on) => !on); setPicked(new Set()); }} className={`${menuItem} text-[var(--text-primary)]`}>
                              <Users className="h-4 w-4" aria-hidden="true" /> {picking ? t('Xong cấp quyền') : t('Cấp quyền')}
                            </button>
                          </MenuItem>
                        )}
                      </MenuItems>
                    </Menu>
                  )}
                </div>
              </div>
            )
          )}
        </div>

        {(modeSwitcher || (isAdmin && every.length > 0 && watching)) && (
          <div className={`flex items-center gap-2 ${watching ? 'flex-wrap' : 'order-2 ml-auto justify-end'}`}>
            {modeSwitcher}
            {isAdmin && every.length > 0 && watching && (
              <button type="button" onClick={() => setEditing('new')} className={`${primaryButton} !min-h-10`}>
                <Plus className="h-4 w-4" aria-hidden="true" /> {t('Thêm video')}
              </button>
            )}
          </div>
        )}
      </header>

      {error && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">{error}</p>}

      {loadError ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">{t('Chưa tải được danh sách video. Kiểm tra mạng rồi thử lại.')}</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> {t('Thử lại')}</button>
        </div>
      ) : videos === null ? (
        <div role="status" aria-label={t('Đang tải')} className={`${card} flex justify-center p-16`}>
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
                  {english ? 'Luyện sửa đề TOEIC thực chiến' : t('Video bài giảng')}
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  {isAdmin
                    ? t('Chưa có video nào — hãy thêm video đầu tiên bằng link YouTube hoặc tải file từ máy.')
                    : !english
                      ? t('Khóa này chưa có video bài giảng. Nội dung sẽ được thêm dần.')
                      : 'Tài khoản của bạn chưa được cấp quyền xem video nào, hoặc kho video đang được cập nhật. Liên hệ quản trị viên để được cấp quyền; trong lúc đó bạn vẫn luyện được các kỹ năng bên dưới.'}
                </p>
              </div>
            </div>

            {isAdmin && <div className="shrink-0">{addButton}</div>}
          </div>

          {english && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[var(--border)]">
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
          </div>}
        </div>
      ) : !watching ? (
        <div className="space-y-4">
          {isAdmin && selected !== null && (
            <div className="flex flex-wrap items-center gap-2">
              {accessControl(selected, !!inPlaylist[0]?.isPublic)}
            </div>
          )}

          {isAdmin && (picking || viewMode === 'studio') && (
              <div className={`${card} sticky top-2 z-10 flex flex-wrap items-center gap-2 p-3`} role="region" aria-label={t('Đổi quyền nhiều đề')}>
                <span className="text-sm font-bold text-[var(--text-primary)]">{t('{count} đề đã chọn', { count: picked.size })}</span>
                <button type="button" className={`${quietButton} !min-h-9`} onClick={() => setPicked(new Set(byTest(shown).map((g) => g.testName)))}>{t('Chọn tất cả ({count})', { count: byTest(shown).length })}</button>
                <button type="button" className={`${quietButton} !min-h-9`} disabled={picked.size === 0} onClick={() => setPicked(new Set())}>{t('Bỏ chọn')}</button>
                <span className="mx-1 hidden h-5 w-px bg-[var(--border)] sm:block" aria-hidden="true" />
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={`${quietButton} !min-h-9`} onClick={() => changeAccess(0, true, 'public')}>
                  <Globe className="h-4 w-4 text-emerald-500" aria-hidden="true" /> {t('Công khai')}
                </button>
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={`${quietButton} !min-h-9`} onClick={() => changeAccess(0, false, 'private')}>
                  <Lock className="h-4 w-4" aria-hidden="true" /> {t('Riêng tư')}
                </button>
                <button type="button" disabled={picked.size === 0 || bulkBusy} className={primaryButton} onClick={() => setBulkAccount(true)}>
                  <Users className="h-4 w-4" aria-hidden="true" /> {t('Cấp cho tài khoản…')}
                </button>
                {bulkBusy && <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" aria-label={t('Đang lưu')} />}
                <button type="button" className={`${quietButton} !min-h-9 ml-auto`} onClick={() => { setPicking(false); setPicked(new Set()); setViewMode('browse'); }}>
                  <X className="h-4 w-4" aria-hidden="true" /> {t('Xong')}
                </button>
              </div>
            )}

            {shown.length === 0 ? (
              <p className={`${card} p-10 text-center text-sm text-[var(--text-secondary)]`}>
                {every.length > 0 ? t('Không tìm thấy video phù hợp.') : t('Chưa có video nào.')}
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
                            aria-label={t('Chọn tất cả đề')}
                            checked={byTest(shown).length > 0 && byTest(shown).every((g) => picked.has(g.testName))}
                            onChange={(e) => setPicked(e.target.checked ? new Set(byTest(shown).map((g) => g.testName)) : new Set())}
                            className="h-4 w-4 accent-[var(--brand)]"
                          />
                        </th>
                        <th className="px-3 py-3">Video</th>
                        <th className="px-3 py-3">{t('Danh sách phát')}</th>
                        <th className="px-3 py-3">Part</th>
                        <th className="px-3 py-3">{t('Chế độ hiển thị')}</th>
                        <th className="px-4 py-3 text-right">{t('Thao tác')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {shown.map((v) => (
                        <tr key={v.id} className="group hover:bg-[var(--bg-subtle)]/60">
                          <td className="px-4 py-3 align-middle">
                            <input
                              type="checkbox"
                              aria-label={t('Chọn đề {name}', { name: v.testName })}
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
                                  <img src={thumbOf(v)} alt="" loading="lazy" onError={(e) => fallbackThumb(v, e)} className="h-full w-full object-cover" />
                                ) : (
                                  <Play className="mx-auto h-5 w-5 text-[var(--brand)]" />
                                )}
                              </button>
                              <div className="min-w-0">
                                <button type="button" onClick={() => openVideo(v.id)} className="line-clamp-1 text-left font-bold text-[var(--text-primary)] hover:text-[var(--brand-text)] cursor-pointer">
                                  {v.title}
                                </button>
                                <p className="line-clamp-1 text-xs text-[var(--text-muted)]">
                                  {v.description || (v.youtubeId ? `YouTube · ${v.youtubeId}` : t('Video tải lên'))}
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
                              {v.isPublic ? t('Công khai') : t('Riêng tư')}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => openVideo(v.id)} title={t('Xem')} aria-label={t('Xem {title}', { title: v.title })} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer">
                                <Play className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => setEditing(v)} title={t('Sửa')} aria-label={t('Sửa {title}', { title: v.title })} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] cursor-pointer">
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button type="button" onClick={() => setDeleting(v)} title={t('Xóa')} aria-label={t('Xóa {title}', { title: v.title })} className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer">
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
                {unfinished && <ContinueCard video={unfinished} thumbnail={thumbnailOf(unfinished)} onOpen={() => openVideo(unfinished.id)} />}

                {/* Playlist banner when a specific playlist is selected from the left sidebar */}
                {selected !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3">
                    <div className="flex items-center gap-3">
                      <h2 className="text-base font-extrabold text-[var(--text-primary)]">{testHeading(selected)}</h2>
                      <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        {t('đã xem {watched}/{total}', { watched: inPlaylist.filter((v) => v.watched).length, total: inPlaylist.length })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isAdmin && accessControl(selected, !!inPlaylist[0]?.isPublic)}
                      <button type="button" onClick={() => setPlaylist(null)} className="text-xs font-bold text-[var(--brand-text)] hover:underline cursor-pointer">
                        {t('Xem tất cả')}
                      </button>
                    </div>
                  </div>
                )}

                <div className="@container">
                  <VideoGrid
                    videos={[...tests, ...lessons].flatMap((g) => g.videos)}
                    check={(v) => isAdmin && picking ? (
                      <input
                        type="checkbox"
                        aria-label={t('Chọn đề {name}', { name: v.testName })}
                        checked={picked.has(v.testName)}
                        onChange={(e) => setPicked((old) => { const next = new Set(old); if (e.target.checked) next.add(v.testName); else next.delete(v.testName); return next; })}
                        className="h-4 w-4 cursor-pointer accent-[var(--brand)]"
                      />
                    ) : null}
                    thumbnailOf={thumbnailOf}
                    onOpen={openVideo}
                    menu={(v) => adminActions(v, true)}
                  />
                </div>
                {isAdmin && <LengthFiller videos={shown} onLength={onLength} />}
              </div>
            )}
        </div>
      ) : (
        /* YouTube-style Watch Layout: 16:9 theater player + description box on left, thumbnail playlist on right */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <section aria-label={t('Trình phát')} className="min-w-0 space-y-3">
            {active ? (
              <>
                <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
                  <div className="mx-auto aspect-video w-full lg:max-w-[calc((100dvh-16rem)*16/9)]">
                    <LessonPlayer key={active.id} video={active} isAdmin={isAdmin} onProgress={onProgress} />
                  </div>
                </div>

                <div className={`${card} space-y-3 p-4`}>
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
                      <button type="button" aria-pressed={active.watched} onClick={() => setWatched(active, !active.watched)} className={`${quietButton} ${strongQuiet} ${active.watched ? '!border-emerald-500 !bg-emerald-500/10 !text-emerald-700 dark:!text-emerald-300' : ''}`}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {active.watched ? t('Đã xem') : t('Đánh dấu đã xem')}
                      </button>
                      <button type="button" disabled={position <= 0} onClick={() => switchVideo(shown[position - 1].id)} className={`${quietButton} ${strongQuiet}`}>
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {t('Trước')}
                      </button>
                      <button type="button" disabled={position >= shown.length - 1} onClick={() => switchVideo(shown[position + 1].id)} className={`${primaryButton} !min-h-10 !px-5 !text-sm`}>
                        {t('Tiếp theo')} <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
              <p className={`${card} p-10 text-center text-sm text-[var(--text-secondary)]`}>{t('Chưa có video cho phần này.')}</p>
            )}
          </section>

          <aside aria-label={t('Danh sách video')} className={`${card} flex min-w-0 flex-col gap-3 p-4 lg:max-h-[calc(100dvh-10rem)]`}>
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
                          <span className="relative block w-28 shrink-0 overflow-hidden rounded-lg border border-[var(--border)]/80">
                            <Cover video={v} thumbnail={thumbnailOf(v)} mini />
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
        title={t('Xóa video?')}
        description={deleting ? <span>{t('Video "{title}" sẽ bị gỡ khỏi danh sách.', { title: deleting.title })}</span> : null}
        cancelText={t('Hủy')}
        confirmText={t('Xóa')}
        isProcessing={busyDelete}
      />
    </div>
  );
}
