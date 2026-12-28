"use client";

import React, { useEffect, useState } from 'react';
import { Headphones, Mic, MonitorPlay, Play, X } from 'lucide-react';
import { toeicYears } from '@/lib/dictation/toeic';
import { Select } from '@/components/ui/Select';
import { clearResume, loadResume, type ResumablePractice } from '@/lib/dictation/session';
import { clearJump, lessonSentence, pendingJump } from '@/lib/dictation/noteJump';
import { currentOwner } from '@/lib/dictation/owner';
import { claimTabPractice } from '@/lib/dictation/tabOwner';
import { practiceStorageKey, restorePracticeProgress, sanitizeActivePractice, sanitizeToeicNav, type ActivePractice } from '@/lib/dictation/persisted';
import { clearSession, readSession, useSessionState, writeSession } from '@/lib/sessionState';
import { YouTubeLesson } from '../listening/YouTubeLesson';
import { PracticeSession } from './PracticeSession';
import { SummaryPractice } from './SummaryPractice';
import { focusRing } from './PracticeParts';
import { useT } from '@/lib/i18n/useT';
import { ToeicBrowser, type ToeicNav } from './ToeicBrowser';
import { EnglishOnly } from '@/components/course/EnglishOnly';
import { usePracticeProgress } from './usePracticeProgress';
import { useSuppressTetMusic } from '../tet/useTetMusic';
import type { PracticeSpec } from './types';

type Section = 'toeic' | 'youtube' | 'summary';
type PracticeMode = 'dictation' | 'shadowing';

const MODES: { id: PracticeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dictation', label: 'Chép chính tả', icon: Headphones },
  { id: 'shadowing', label: 'Shadowing', icon: Mic },
];

const DICTATION_SOURCES: { id: 'toeic' | 'youtube'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'toeic', label: 'Đề TOEIC', icon: Headphones },
  { id: 'youtube', label: 'YouTube', icon: MonitorPlay },
];

const sanitizeSection = (raw: unknown): Section | undefined =>
  raw === 'toeic' || raw === 'youtube' || raw === 'summary' ? raw : undefined;

function ResumeCard({ saved, onContinue, onForget }: { saved: ResumablePractice; onContinue: () => void; onForget: () => void }) {
  const t = useT();
  const total = saved.state.queueIds.length;
  return (
    <section aria-label={t('Bài đang luyện dở')} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[var(--brand)] bg-[var(--brand-light)] px-5 py-4">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xs font-semibold text-[var(--brand-text)]">{t('Đang luyện dở')}</p>
        <p className="truncate text-sm font-bold text-[var(--text-primary)]">{saved.spec.title}</p>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {t('{subtitle} · câu {current}/{total}', { subtitle: saved.spec.subtitle ?? '', current: saved.state.index + 1, total })}
        </p>
      </div>
      <button type="button" onClick={onContinue} className={`inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-[var(--text-inverse)] hover:brightness-95 ${focusRing}`}>
        <Play className="h-4 w-4 fill-current" aria-hidden="true" /> {t('Tiếp tục')}
      </button>
      <button type="button" onClick={onForget} aria-label={t('Bỏ bài đang dở')} className={`flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-card)] ${focusRing}`}>
        <X className="h-4 w-4" />
      </button>
    </section>
  );
}

export function DictationHub() {
  const t = useT();
  useSuppressTetMusic(true);
  // before anything saved in this tab is read back: it may be another account's
  useState(() => typeof window !== 'undefined' && claimTabPractice(window.localStorage, window.sessionStorage));
  // Where the user is (tab, test, running session) is kept per browser tab, so a reload brings the page back as it was.
  const [section, setSection, sectionRestored] = useSessionState<Section>('dictation:section', 'toeic', sanitizeSection);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('dictation');
  const [session, setSession, sessionRestored] = useSessionState<ActivePractice | null>('dictation:session', null, sanitizeActivePractice);
  const years = toeicYears();
  const [toeicNav, setToeicNav, navRestored] = useSessionState<ToeicNav>('dictation:toeic-nav', { testId: null, part: 1, year: years[0]?.year }, sanitizeToeicNav);
  const [youtubePracticing, setYoutubePracticing] = useState(false);
  const activeYear = toeicNav.year ?? years[0]?.year;
  // Inside a test the page title and source tabs make way for the test itself.
  const insideTest = (section === 'toeic' && toeicNav.testId !== null) || (section === 'youtube' && youtubePracticing);

  const chooseSection = (next: Section) => {
    setSection(next);
  };
  const { progress, record } = usePracticeProgress();
  // A session left half way, read again every time the lists come back into view.
  const [resume, setResume] = useState<ResumablePractice | null>(null);
  useEffect(() => {
    if (!session) setResume(loadResume(window.localStorage, currentOwner(window.localStorage, window.sessionStorage)));
  }, [session]);

  // Arriving from a note: a video is opened by the YouTube tab itself, a TOEIC sentence here.
  const restored = sectionRestored && sessionRestored && navRestored;
  useEffect(() => {
    if (!restored) return;
    const jump = pendingJump();
    if (!jump) return;
    if (jump.type === 'video') {
      setSection('youtube');
      setSession(null);
      return;
    }
    clearJump();
    const found = lessonSentence(jump.lessonId);
    if (!found) return;
    const { spec, index } = found;
    // answers already given in this tab are kept; only the place moves
    const earlier = restorePracticeProgress(spec, readSession(practiceStorageKey(spec)));
    writeSession(practiceStorageKey(spec), { queueIds: spec.segments.map((s) => s.id), index, input: '', outcomes: (earlier?.outcomes ?? []).filter((o) => o.segmentId !== spec.segments[index].id), finished: false });
    setSection('toeic');
    setSession((prev) => ({ spec, run: (prev?.run ?? 0) + 1 }));
  }, [restored, setSection, setSession]);

  // Wait for the saved position, so the page does not flash the first tab before jumping to where the user was.
  if (!restored) return <div className="min-h-96" aria-busy="true" />;

  if (session) {
    return (
      <PracticeSession
        key={session.run}
        spec={session.spec}
        onExit={() => setSession(null)}
        onItemsDone={(items) => items.forEach((item) => record(item.id, item.score))}
      />
    );
  }

  const start = (spec: PracticeSpec) => {
    // a fresh start, not a reload: forget where an earlier run of this exercise stopped
    clearSession(practiceStorageKey(spec));
    setSession((prev) => ({ spec, run: (prev?.run ?? 0) + 1 }));
  };

  const carryOn = (saved: ResumablePractice) => {
    writeSession(practiceStorageKey(saved.spec), saved.state);
    setSession((prev) => ({ spec: saved.spec, run: (prev?.run ?? 0) + 1 }));
  };
  const forget = () => {
    clearResume(window.localStorage);
    setResume(null);
  };

  return (
    <div className="pb-24 animate-fade-up">
      <div className="space-y-6">
        {!insideTest && (
          <header className="flex min-h-10 flex-wrap items-center justify-between gap-4">
            {/* Cụm trái: Tiêu đề + Khay chuyển chế độ Chép chính tả / Shadowing */}
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="text-2xl font-bold tracking-tight text-[#231F20]">{t('Luyện nghe')}</h1>
              <div role="tablist" aria-label={t('Chế độ luyện nghe')} className="inline-flex h-10 items-center rounded-xl border border-[#E5CFD2] bg-[#EFE3E5]/80 p-1">
                {MODES.map(({ id, label, icon: Icon }) => {
                  const active = practiceMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setPracticeMode(id);
                        if (section === 'summary') chooseSection('toeic');
                      }}
                      className={`inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-all ${focusRing} ${
                        active ? 'bg-white text-[#8C2332] shadow-sm' : 'text-[#524345] hover:text-[#231F20]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {id === 'dictation' ? t('Chép chính tả') : label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cụm phải: Nguồn Đề TOEIC / YouTube + Dropdown năm */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div role="tablist" aria-label={t('Nguồn bài luyện nghe')} className="inline-flex h-10 items-center rounded-xl border border-[#DFC7CA] bg-[#EAD6D8] p-1">
                {DICTATION_SOURCES.map(({ id, label, icon: Icon }) => {
                  const active = section === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => chooseSection(id)}
                      className={`inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-all ${focusRing} ${
                        active ? 'bg-[#8C2332] text-white shadow-xs' : 'text-[#524345] hover:text-[#231F20]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {id === 'toeic' ? t('Đề TOEIC') : label}
                    </button>
                  );
                })}
              </div>
              {section === 'toeic' && years.length > 1 && (
                <Select
                  value={activeYear ?? ''}
                  onChange={(val) => setToeicNav({ ...toeicNav, year: Number(val) })}
                  options={years.map((y) => ({ value: y.year, label: t('Năm {year}', { year: y.year }) }))}
                  ariaLabel={t('Năm')}
                  variant="filter"
                  className="min-w-[120px] whitespace-nowrap [&>button]:!h-10 [&>button]:!min-h-10 [&>button]:!min-w-[120px] [&>button]:!whitespace-nowrap [&>button]:!rounded-xl [&>button]:!border-[#DFC7CA] [&>button]:!bg-[#EAD6D8] [&>button]:!text-[#231F20]"
                />
              )}
            </div>
          </header>
        )}

        <div role="tabpanel">
          {section === 'toeic' && (
            <EnglishOnly what={t('đề nghe chép')}>
              <div className="space-y-5">
                {resume && <ResumeCard saved={resume} onContinue={() => carryOn(resume)} onForget={forget} />}
                <ToeicBrowser
                  progress={progress}
                  nav={toeicNav}
                  onNavChange={setToeicNav}
                  onStart={start}
                  practiceType={practiceMode}
                  onPracticeTypeChange={setPracticeMode}
                />
              </div>
            </EnglishOnly>
          )}
          {section === 'youtube' && <YouTubeLesson initialMode={practiceMode} onPracticingChange={setYoutubePracticing} />}
          {section === 'summary' && <SummaryPractice />}
        </div>
      </div>
    </div>
  );
}
