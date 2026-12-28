"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n/useT';
import { pathItemTarget, rememberPathTarget } from '@/lib/learningPathItem';
import { ArrowRight, CheckCircle2, Compass, Layers, MessageCircle, Loader2, Sparkles, Target, TrendingUp, ArrowLeft } from 'lucide-react';
import { learningPathsApi, LearningPath, LearningPathItem } from '@/lib/learningPathsApi';
import { COURSE_TEMPLATES, type TemplateSection } from '@/lib/learningPathTemplates';
import { Skeleton } from '../hub/primitives';
import { EnglishOnly } from '@/components/course/EnglishOnly';
import { IconPlus, IconClose, IconBook, IconCheck, IconPlay, IconLock } from '../icons';

const PATH_TEMPLATES: {
  title: string;
  description: string;
  goal: string;
  expectedLevel: string;
  tag: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Own chapters and steps; templates without them start from STARTER_SECTIONS. */
  sections?: TemplateSection[];
}[] = [
  {
    title: 'Chinh phục TOEIC 650+ trong 60 ngày',
    description: 'Luyện nghe Part 1–4, từ vựng cốt lõi và chiến thuật đọc hiểu Part 5–7.',
    goal: 'TOEIC 650+',
    expectedLevel: 'B1 - Trung cấp',
    tag: 'TOEIC',
    accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    icon: Target,
  },
  {
    title: 'Giao tiếp Công sở & Phỏng vấn tự tin',
    description: 'Thực hành hội thoại tình huống, phát âm chuẩn và phản xạ tự nhiên.',
    goal: 'Giao tiếp trôi chảy',
    expectedLevel: 'B1 - B2',
    tag: 'Speaking',
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    icon: Sparkles,
  },
  {
    title: 'Lấy lại nền tảng Tiếng Anh từ gốc',
    description: 'Hệ thống lại ngữ pháp trọng tâm và 500 từ vựng thiết yếu nhất.',
    goal: 'Vững nền tảng A2',
    expectedLevel: 'A1 - A2',
    tag: 'Foundation',
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
    icon: Compass,
  },
  {
    title: 'Chinh phục TOEIC 750+',
    description: 'Luyện nghe và đọc hiểu TOEIC chuyên sâu, bứt phá kỹ năng xử lý đề thi.',
    goal: 'TOEIC 750+',
    expectedLevel: 'B1 - B2',
    tag: 'TOEIC',
    accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20',
    icon: TrendingUp,
  },
  ...COURSE_TEMPLATES.map((t, i) => ({
    title: t.title,
    description: t.description,
    goal: t.goal,
    expectedLevel: t.expectedLevel,
    tag: t.tag,
    accent: i === 0
      ? 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20'
      : 'text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20',
    icon: MessageCircle,
    sections: t.sections,
  })),
];

const STARTER_SECTIONS: {
  title: string;
  items: { title: string; type: LearningPathItem['type']; referenceId?: string }[];
}[] = [
  {
    title: 'Chặng 1: Củng cố nền tảng & Từ vựng cốt lõi',
    items: [
      { title: 'Ôn tập 20 từ vựng thiết yếu đầu tiên', type: 'vocab' },
      { title: 'Hệ thống ngữ pháp trọng tâm trong khóa học', type: 'youtube' },
    ],
  },
  {
    title: 'Chặng 2: Luyện nghe chủ động & Chép chính tả',
    items: [
      { title: 'Nghe chép chính tả bài ngắn (10 câu)', type: 'dictation' },
      { title: 'Nghe video hội thoại thực tế kèm phụ đề', type: 'youtube' },
    ],
  },
  {
    title: 'Chặng 3: Phản xạ Shadowing & Tổng ôn',
    items: [
      { title: 'Thực hành nói đuổi Shadowing 5 phút', type: 'shadowing' },
      { title: 'Kiểm tra lại toàn bộ từ vựng đã lưu', type: 'vocab' },
    ],
  },
];

export function LearningPathsView() {
  const router = useRouter();
  const t = useT();
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [selectedPath, setSelectedPath] = useState<LearningPath | null>(null);
  const [mode, setMode] = useState<'list' | 'detail' | 'create'>('list');
  const [loading, setLoading] = useState(false);
  const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [confirmDeletePath, setConfirmDeletePath] = useState(false);
  const [armedSectionId, setArmedSectionId] = useState<number | null>(null);
  const [armedItemId, setArmedItemId] = useState<number | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState('');
  const [expectedLevel, setExpectedLevel] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);

  // Edit item/section state
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<LearningPathItem['type']>('youtube');
  const [newItemRef, setNewItemRef] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<number | null>(null);

  const loadPaths = async () => {
    setLoading(true);
    try {
      const data = await learningPathsApi.getMyPaths();
      setPaths(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPaths();
  }, []);

  const loadPathDetails = async (id: number) => {
    setLoading(true);
    try {
      const data = await learningPathsApi.getPath(id);
      setSelectedPath(data);
      setMode('detail');
    } catch {
      alert(t('Không thể tải lộ trình. Có thể nó đã bị xóa hoặc không có quyền truy cập.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePath = async () => {
    if (!title.trim()) return;
    try {
      await learningPathsApi.createPath({ title, description, goal, expectedLevel, isPrivate });
      setTitle('');
      setDescription('');
      setGoal('');
      setExpectedLevel('');
      setMode('list');
      loadPaths();
    } catch {
      alert(t('Lỗi khi tạo lộ trình.'));
    }
  };

  const handleCreateFromTemplate = async (tpl: (typeof PATH_TEMPLATES)[number]) => {
    if (creatingTemplate) return;
    setCreatingTemplate(tpl.title);
    try {
      if (tpl.sections) {
        // one request: the server saves the whole path, or none of it
        const created = await learningPathsApi.createPathWithSections({
          title: tpl.title,
          description: tpl.description,
          goal: tpl.goal,
          expectedLevel: tpl.expectedLevel,
          sections: tpl.sections,
        });
        await loadPaths();
        if (created?.id) await loadPathDetails(created.id);
        return;
      }
      const created = await learningPathsApi.createPath({
        title: tpl.title,
        description: tpl.description,
        goal: tpl.goal,
        expectedLevel: tpl.expectedLevel,
        isPrivate: true,
      });
      if (created?.id) {
        for (const sec of STARTER_SECTIONS) {
          const createdSection = await learningPathsApi.createSection(created.id, sec.title);
          if (createdSection?.id) {
            for (const item of sec.items) {
              await learningPathsApi.createItem(createdSection.id, item);
            }
          }
        }
      }
      await loadPaths();
      if (created?.id) {
        await loadPathDetails(created.id);
      }
    } catch {
      alert(t('Không thể tạo lộ trình mẫu lúc này.'));
    } finally {
      setCreatingTemplate(null);
    }
  };

  const handleCreateSection = async (pathId: number) => {
    const sTitle = newSectionTitle.trim();
    if (!sTitle) return;
    try {
      await learningPathsApi.createSection(pathId, sTitle);
      setNewSectionTitle('');
      setAddingSection(false);
      await loadPathDetails(pathId);
    } catch {
      alert(t('Lỗi khi tạo phần học'));
    }
  };

  const handleSeedStarterSections = async (pathId: number) => {
    setSeedingStarter(true);
    try {
      for (const sec of STARTER_SECTIONS) {
        const createdSection = await learningPathsApi.createSection(pathId, sec.title);
        if (createdSection?.id) {
          for (const item of sec.items) {
            await learningPathsApi.createItem(createdSection.id, item);
          }
        }
      }
      await loadPathDetails(pathId);
    } catch {
      alert(t('Không thể khởi tạo chặng học mẫu lúc này.'));
    } finally {
      setSeedingStarter(false);
    }
  };

  const handleOpenItem = (item: LearningPathItem) => {
    const target = pathItemTarget(item);
    if ('url' in target) window.open(target.url, '_blank', 'noopener,noreferrer');
    else {
      rememberPathTarget(target);
      router.push(`/${target.tab}`);
    }
  };

  const handleCreateItem = async (sectionId: number) => {
    if (!newItemTitle.trim()) return;
    try {
      await learningPathsApi.createItem(sectionId, {
        title: newItemTitle,
        type: newItemType,
        referenceId: newItemRef
      });
      setNewItemTitle('');
      setNewItemRef('');
      setActiveSectionId(null);
      if (selectedPath) loadPathDetails(selectedPath.id);
    } catch {
      alert(t('Lỗi khi thêm bài học'));
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    try {
      await learningPathsApi.deleteItem(itemId);
      setArmedItemId(null);
      if (selectedPath) loadPathDetails(selectedPath.id);
    } catch {
      alert(t('Lỗi khi xóa bài học'));
    }
  };

  const handleDeleteSection = async (sectionId: number) => {
    try {
      await learningPathsApi.deleteSection(sectionId);
      setArmedSectionId(null);
      if (selectedPath) loadPathDetails(selectedPath.id);
    } catch {
      alert(t('Lỗi khi xóa phần học'));
    }
  };

  const handleDeletePath = async (id: number) => {
    try {
      await learningPathsApi.deletePath(id);
      setConfirmDeletePath(false);
      setMode('list');
      loadPaths();
    } catch {
      alert(t('Lỗi khi xóa lộ trình'));
    }
  };

  const toggleItemCompletion = async (item: LearningPathItem) => {
    try {
      if (item.completed) {
        await learningPathsApi.unmarkItemCompleted(item.id);
      } else {
        await learningPathsApi.markItemCompleted(item.id);
      }
      if (selectedPath) loadPathDetails(selectedPath.id);
    } catch (e) {
      console.warn(e);
    }
  };

  const renderIconForType = (type: string) => {
    switch (type) {
      case 'youtube': return <IconPlay className="w-4 h-4 text-rose-500" />;
      case 'vocab': return <IconBook className="w-4 h-4 text-blue-500" />;
      case 'dictation': return <IconBook className="w-4 h-4 text-emerald-500" />;
      case 'shadowing': return <IconPlay className="w-4 h-4 text-indigo-500" />;
      case 'communication': return <MessageCircle className="w-4 h-4 text-sky-500" />;
      case 'lesson': return <IconBook className="w-4 h-4 text-violet-500" />;
      default: return <IconBook className="w-4 h-4 text-slate-500" />;
    }
  };

  const renderTypeLabel = (type: string) => {
    switch (type) {
      case 'youtube': return t('Video YouTube');
      case 'vocab': return t('Từ vựng');
      case 'dictation': return t('Chép chính tả');
      case 'shadowing': return 'Shadowing';
      case 'communication': return t('Hội thoại AI');
      case 'lesson': return t('Bài học khóa học');
      default: return t('Khác');
    }
  };

  if (mode === 'create') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-up">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black">{t('Tạo lộ trình học mới')}</h2>
          <button onClick={() => setMode('list')} className="p-2 hover:bg-[var(--bg-subtle)] rounded-full transition-colors"><IconClose /></button>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
          <div>
            <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">{t('Tên lộ trình *')}</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder={t('VD: Luyện nghe 30 ngày...')} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">{t('Mô tả')}</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder={t('Chi tiết lộ trình...')} className="input w-full h-24 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">{t('Mục tiêu (VD: TOEIC 600)')}</label>
              <input type="text" value={goal} onChange={e => setGoal(e.target.value)} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">{t('Trình độ dự kiến')}</label>
              <input type="text" value={expectedLevel} onChange={e => setExpectedLevel(e.target.value)} className="input w-full" />
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <input type="checkbox" id="isPrivate" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600" />
            <label htmlFor="isPrivate" className="text-sm font-medium">{t('Bảo mật: Chỉ mình tôi có thể xem lộ trình này')}</label>
          </div>
          <button onClick={handleCreatePath} disabled={!title.trim()} className="btn-primary w-full py-3 rounded-xl font-bold mt-4">
            {t('Tạo lộ trình')}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'detail' && selectedPath) {
    const sections = selectedPath.sections ?? [];
    const progressTotal = sections.reduce((acc, s) => acc + (s.items?.length || 0), 0);
    const progressCompleted = sections.reduce((acc, s) => acc + (s.items?.filter((i) => i.completed)?.length || 0), 0);
    const progressPct = progressTotal === 0 ? 0 : Math.round((progressCompleted / progressTotal) * 100);
    const remainingCount = Math.max(0, progressTotal - progressCompleted);
    const nextItem = sections.flatMap((s) => s.items ?? []).find((i) => !i.completed);

    const firstIncompleteSectionId = sections.find((s) => (s.items ?? []).some((i) => !i.completed))?.id;

    return (
      <div className="space-y-6 animate-fade-up">
        {/* Unified Hero Roadmap Card */}
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => { setAddingSection(false); setMode('list'); }} aria-label={t('Quay lại')} title={t('Quay lại')} className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              onClick={() => {
                if (confirmDeletePath) {
                  handleDeletePath(selectedPath.id);
                } else {
                  setConfirmDeletePath(true);
                }
              }}
              onBlur={() => setConfirmDeletePath(false)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                confirmDeletePath
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-900/20 dark:text-rose-400'
              }`}
            >
              {confirmDeletePath ? t('Bấm lần nữa để xóa') : t('Xóa lộ trình')}
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="flex flex-wrap items-center gap-2 text-2xl font-black tracking-tight text-[var(--text-primary)] md:text-3xl">
                {selectedPath.title}
                {selectedPath.isPrivate && <IconLock className="h-5 w-5 shrink-0 text-slate-400" />}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {selectedPath.description || t('Thiết lập từng chặng học rõ ràng để chinh phục mục tiêu mỗi ngày.')}
              </p>
              {(selectedPath.goal || selectedPath.expectedLevel) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedPath.goal && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 py-1 text-xs font-bold text-[var(--brand-text)]">
                      <Target className="h-3.5 w-3.5" /> {t('Mục tiêu: {goal}', { goal: selectedPath.goal })}
                    </span>
                  )}
                  {selectedPath.expectedLevel && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                      {t('Trình độ: {level}', { level: selectedPath.expectedLevel })}
                    </span>
                  )}
                </div>
              )}
            </div>

            {nextItem && (
              <button
                type="button"
                onClick={() => handleOpenItem(nextItem)}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--text-inverse)] shadow-sm transition-colors hover:bg-[var(--brand-hover)]"
              >
                {t('Học bài tiếp theo')}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-[var(--text-primary)]">{t('Tiến độ chinh phục lộ trình')}</span>
              <span className="text-sm font-black text-[var(--brand-text)]">
                {t('{done}/{total} bài ({pct}%)', { done: progressCompleted, total: progressTotal, pct: progressPct })}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
              <div
                className="h-full rounded-full bg-[var(--brand)] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Layers className="h-3.5 w-3.5 text-[var(--brand)]" />
                {t('{n} chặng học', { n: sections.length })}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                {t('Đã xong {n} bài', { n: progressCompleted })}
              </span>
              {remainingCount > 0 && <span>{t('Còn lại {n} bài để về đích', { n: remainingCount })}</span>}
            </div>
          </div>
        </div>

        {/* Sections & Items Timeline */}
        <div className="space-y-4">
          {sections.length === 0 && !addingSection && (
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-6 text-center shadow-xs md:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
                <Compass className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-[var(--text-primary)]">
                {t('Chia lộ trình thành các chặng nhỏ để dễ về đích')}
              </h3>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-[var(--text-secondary)]">
                {t('Bạn có thể khởi tạo nhanh 3 chặng học tiêu chuẩn (Từ vựng · Nghe chép · Shadowing) hoặc tự thêm từng phần học theo ý muốn.')}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSeedStarterSections(selectedPath.id)}
                  disabled={seedingStarter}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-[var(--text-inverse)] shadow-xs transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60"
                >
                  {seedingStarter ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {seedingStarter ? t('Đang khởi tạo...') : t('Khởi tạo nhanh 3 chặng học mẫu')}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingSection(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-2.5 text-sm font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-text)]"
                >
                  <IconPlus className="h-4 w-4" /> {t('Tự thêm phần học')}
                </button>
              </div>
            </div>
          )}

          {sections.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {sections.map((section, idx) => {
                const secItems = section.items ?? [];
                const secDone = secItems.filter((i) => i.completed).length;
                const secTotal = secItems.length;
                const secPct = secTotal === 0 ? 0 : Math.round((secDone / secTotal) * 100);
                const stageNum = String(idx + 1).padStart(2, '0');
                const isSecDone = secTotal > 0 && secDone === secTotal;
                const isSecActive = section.id === firstIncompleteSectionId;

                return (
                  <div
                    key={section.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] shadow-xs transition-colors ${
                      isSecActive
                        ? 'border-[var(--brand)]/50'
                        : isSecDone
                          ? 'border-emerald-500/40'
                          : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                              isSecActive
                                ? 'bg-[var(--brand)] text-[var(--text-inverse)]'
                                : isSecDone
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {stageNum}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="truncate text-sm font-extrabold text-[var(--text-primary)]">{section.title}</h3>
                              {isSecActive && (
                                <span className="rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-text)]">
                                  {t('Đang học')}
                                </span>
                              )}
                              {isSecDone && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  {t('Hoàn thành')}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-secondary)]">
                              {secTotal === 0 ? t('Chưa có bài học') : t('{done}/{total} bài ({pct}%)', { done: secDone, total: secTotal, pct: secPct })}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            if (armedSectionId === section.id) {
                              handleDeleteSection(section.id);
                            } else {
                              setArmedSectionId(section.id);
                            }
                          }}
                          onBlur={() => setArmedSectionId(null)}
                          className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold transition-colors ${
                            armedSectionId === section.id
                              ? 'bg-rose-600 text-white'
                              : 'text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20'
                          }`}
                        >
                          {armedSectionId === section.id ? t('Xóa?') : t('Xóa phần')}
                        </button>
                      </div>
                      {secTotal > 0 && (
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${isSecDone ? 'bg-emerald-500' : 'bg-[var(--brand)]'}`}
                            style={{ width: `${secPct}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col divide-y divide-[var(--border)]">
                      {secItems.map((item) => {
                        const isNext = nextItem?.id === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2.5 px-4 py-3 transition-colors ${
                              item.completed
                                ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                                : isNext
                                  ? 'bg-[var(--brand-light)]/25'
                                  : 'hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <button
                                onClick={() => toggleItemCompletion(item)}
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${item.completed ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 text-transparent hover:border-indigo-400 dark:border-slate-600'}`}
                              >
                                <IconCheck className="h-3 w-3" />
                              </button>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`truncate text-sm font-bold ${item.completed ? 'text-emerald-700 line-through opacity-70 dark:text-emerald-400' : 'text-[var(--text-primary)]'}`}>
                                    {item.title}
                                  </span>
                                  {isNext && (
                                    <span className="rounded-full bg-[var(--brand)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-inverse)]">
                                      {t('Tiếp theo')}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                                  {renderIconForType(item.type)} {renderTypeLabel(item.type)}
                                </div>
                              </div>
                            </div>
                            <div className="flex shrink-0 gap-1.5">
                              {!item.completed && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenItem(item)}
                                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                                    isNext
                                      ? 'bg-[var(--brand)] text-[var(--text-inverse)] hover:bg-[var(--brand-hover)]'
                                      : 'bg-[var(--brand-light)] text-[var(--brand-text)] hover:bg-[var(--brand)] hover:text-[var(--text-inverse)]'
                                  }`}
                                >
                                  {t('Học')}
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  if (armedItemId === item.id) {
                                    handleDeleteItem(item.id);
                                  } else {
                                    setArmedItemId(item.id);
                                  }
                                }}
                                onBlur={() => setArmedItemId(null)}
                                className={`rounded-lg px-1.5 py-1 text-xs font-bold transition-colors ${
                                  armedItemId === item.id
                                    ? 'bg-rose-600 text-white'
                                    : 'text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20'
                                }`}
                              >
                                {armedItemId === item.id ? t('Xóa?') : <IconClose className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Add Item Form */}
                      <div className="mt-auto">
                        {activeSectionId === section.id ? (
                          <div className="space-y-2.5 bg-[var(--bg-subtle)] p-3.5">
                            <input type="text" value={newItemTitle} onChange={(e) => setNewItemTitle(e.target.value)} placeholder={t('Tên bài học...')} className="input w-full py-1.5 text-sm" />
                            <div className="flex gap-2">
                              <select value={newItemType} onChange={(e) => setNewItemType(e.target.value as LearningPathItem['type'])} className="input w-1/2 py-1.5 text-xs">
                                <option value="youtube">{t('Video YouTube')}</option>
                                <option value="vocab">{t('Từ vựng')}</option>
                                <option value="dictation">{t('Chép chính tả')}</option>
                                <option value="shadowing">Shadowing</option>
                                <option value="communication">{t('Hội thoại AI')}</option>
                              </select>
                              <input type="text" value={newItemRef} onChange={(e) => setNewItemRef(e.target.value)} placeholder={t('Link / ID...')} className="input flex-1 py-1.5 text-xs" />
                            </div>
                            <div className="flex justify-end gap-2">
                              <button onClick={() => setActiveSectionId(null)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--border)]">{t('Hủy')}</button>
                              <button onClick={() => handleCreateItem(section.id)} disabled={!newItemTitle.trim()} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm">{t('Thêm bài')}</button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setActiveSectionId(section.id)} className="flex w-full items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/20">
                            <IconPlus className="h-3.5 w-3.5" /> {t('Thêm bài học mới')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {addingSection ? (
            <div className="space-y-3 rounded-2xl border border-[var(--brand)]/40 bg-[var(--bg-card)] p-4 shadow-xs">
              <label htmlFor="new-section-title" className="block text-sm font-bold text-[var(--text-primary)]">
                {t('Tên phần học mới')}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="new-section-title"
                  type="text"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateSection(selectedPath.id);
                    }
                  }}
                  placeholder={t('Ví dụ: Chặng 1 - Ngữ pháp nền tảng...')}
                  className="input flex-1 py-2 text-sm"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingSection(false);
                      setNewSectionTitle('');
                    }}
                    className="rounded-xl px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    {t('Hủy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreateSection(selectedPath.id)}
                    disabled={!newSectionTitle.trim()}
                    className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-bold text-[var(--text-inverse)] disabled:opacity-50"
                  >
                    {t('Tạo phần học')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            sections.length > 0 && (
              <button
                onClick={() => setAddingSection(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] p-4 font-bold text-[var(--text-secondary)] transition-all hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/10"
              >
                <IconPlus className="h-5 w-5" /> {t('Thêm phần học mới')}
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  // LIST MODE
  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-[var(--text-primary)]">{t('Lộ trình học của tôi')}</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t('Tự thiết kế con đường học tập hoặc lưu lại các lộ trình hay.')}</p>
        </div>
        <button onClick={() => setMode('create')} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md transition-all flex items-center gap-2">
          <IconPlus className="w-4 h-4" /> {t('Tạo lộ trình')}
        </button>
      </div>

      {loading && paths.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>
      ) : paths.length === 0 ? (
        <EnglishOnly what="lộ trình gợi ý">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-6 md:p-8 space-y-6">
          <div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {t('Chọn mục tiêu để khởi tạo lộ trình đầu tiên')}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              {t('Bấm chọn nhanh một lộ trình gợi ý bên dưới hoặc bấm Tạo lộ trình ở góc trên.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PATH_TEMPLATES.map((tpl) => {
              const Icon = tpl.icon;
              const isBusy = creatingTemplate === tpl.title;
              return (
                <button
                  key={tpl.title}
                  type="button"
                  disabled={Boolean(creatingTemplate)}
                  onClick={() => void handleCreateFromTemplate(tpl)}
                  className="group text-left p-5 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/5 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${tpl.accent}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {tpl.tag}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--text-muted)]">
                        {tpl.expectedLevel}
                      </span>
                    </div>
                    <h4 className="font-bold text-base text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {tpl.title}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs font-bold">
                    <span className="text-indigo-600 dark:text-indigo-400">
                      {t('Mục tiêu: {goal}', { goal: tpl.goal })}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          {t('Dùng lộ trình này')} <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        </EnglishOnly>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paths.map(path => (
              <div key={path.id} onClick={() => loadPathDetails(path.id)} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer group flex flex-col">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-bold group-hover:text-indigo-600 transition-colors line-clamp-1">{path.title}</h3>
                  {path.isPrivate && <IconLock className="w-4 h-4 text-slate-400 shrink-0 ml-2" />}
                </div>
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-4 flex-1">{path.description || t('Không có mô tả')}</p>

                <div className="flex gap-2">
                  {path.goal && <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded text-xs font-bold">{t('Mục tiêu: {goal}', { goal: path.goal })}</span>}
                  {path.expectedLevel && <span className="px-2 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded text-xs font-bold">{t('Trình độ: {level}', { level: path.expectedLevel })}</span>}
                </div>
              </div>
            ))}
          </div>

          {(() => {
            const existingTitles = new Set(paths.map((p) => p.title.trim().toLowerCase()));
            const remainingTemplates = PATH_TEMPLATES.filter((t) => !existingTitles.has(t.title.trim().toLowerCase()));
            if (remainingTemplates.length === 0) return null;
            return (
              <section className="bg-[var(--bg-card)] border border-[var(--border)] rounded-3xl p-6 space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[var(--text-primary)]">{t('Khám phá thêm lộ trình gợi ý')}</h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                    {t('Thêm nhanh lộ trình có sẵn kèm 3 chặng học chuẩn để mở rộng mục tiêu của bạn.')}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {remainingTemplates.map((tpl) => {
                    const Icon = tpl.icon;
                    const isBusy = creatingTemplate === tpl.title;
                    return (
                      <button
                        key={tpl.title}
                        type="button"
                        disabled={Boolean(creatingTemplate)}
                        onClick={() => void handleCreateFromTemplate(tpl)}
                        className="group text-left p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/5 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-60"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${tpl.accent}`}>
                              <Icon className="w-3.5 h-3.5" />
                              {tpl.tag}
                            </span>
                            <span className="text-[11px] font-bold text-[var(--text-muted)]">{tpl.expectedLevel}</span>
                          </div>
                          <h4 className="font-bold text-sm text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {tpl.title}
                          </h4>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{tpl.description}</p>
                        </div>
                        <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs font-bold">
                          <span className="text-indigo-600 dark:text-indigo-400">{tpl.goal}</span>
                          <span className="inline-flex items-center gap-1 text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <>{t('Thêm lộ trình')} <ArrowRight className="w-3.5 h-3.5" /></>}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })()}
        </div>
      )}
    </div>
  );
}
