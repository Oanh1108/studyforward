"use client";

import React, { useEffect, useState } from 'react';
import { Headphones, MonitorPlay, Play, Sparkles, X } from 'lucide-react';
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
import { ToeicBrowser, type ToeicNav } from './ToeicBrowser';
import { EnglishOnly } from '@/components/course/EnglishOnly';
import { usePracticeProgress } from './usePracticeProgress';
import { useSuppressTetMusic } from '../tet/useTetMusic';
import type { PracticeSpec } from './types';

type Section = 'toeic' | 'youtube' | 'summary';
type PracticeMode = 'dictation' | 'summary';

const MODES: { id: PracticeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dictation', label: 'Nghe chép', icon: Headphones },
  { id: 'summary', label: 'Nghe & Tóm tắt', icon: Sparkles },
];

const DICTATION_SOURCES: { id: 'toeic' | 'youtube'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'toeic', label: 'Đề TOEIC', icon: Headphones },
  { id: 'youtube', label: 'YouTube', icon: MonitorPlay },
];

const sanitizeSection = (raw: unknown): Section | undefined =>
  raw === 'toeic' || raw === 'youtube' || raw === 'summary' ? raw : undefined;

function ResumeCard({ saved, onContinue, onForget }: { saved: ResumablePractice; onContinue: () => void; onForget: () => void }) {
  const total = saved.state.queueIds.length;
  return (
    <section aria-label="Bài đang luyện dở" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-[var(--brand)] bg-[var(--brand-light)] px-5 py-4">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xs font-semibold text-[var(--brand-text)]">Đang luyện dở</p>
        <p className="truncate text-sm font-bold text-[var(--text-primary)]">{saved.spec.title}</p>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {saved.spec.subtitle} · câu {saved.state.index + 1}/{total}
        </p>
      </div>
      <button type="button" onClick={onContinue} className={`inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--brand)] px-5 text-sm font-bold text-[var(--text-inverse)] hover:brightness-95 ${focusRing}`}>
        <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Tiếp tục
      </button>
      <button type="button" onClick={onForget} aria-label="Bỏ bài đang dở" className={`flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-card)] ${focusRing}`}>
        <X className="h-4 w-4" />
      </button>
    </section>
  );
}

export function DictationHub() {
  useSuppressTetMusic(true);
  // before anything saved in this tab is read back: it may be another account's
  useState(() => typeof window !== 'undefined' && claimTabPractice(window.localStorage, window.sessionStorage));
  // Where the user is (tab, test, running session) is kept per browser tab, so a reload brings the page back as it was.
  const [section, setSection, sectionRestored] = useSessionState<Section>('dictation:section', 'toeic', sanitizeSection);
  const [lastDictationSource, setLastDictationSource] = useState<'toeic' | 'youtube'>('toeic');
  const [session, setSession, sessionRestored] = useSessionState<ActivePractice | null>('dictation:session', null, sanitizeActivePractice);
  const [toeicNav, setToeicNav, navRestored] = useSessionState<ToeicNav>('dictation:toeic-nav', { testId: null, part: 1 }, sanitizeToeicNav);
  const [youtubePracticing, setYoutubePracticing] = useState(false);
  const mode: PracticeMode = section === 'summary' ? 'summary' : 'dictation';
  // Inside a test the page title and source tabs make way for the test itself.
  const insideTest = (section === 'toeic' && toeicNav.testId !== null) || (section === 'youtube' && youtubePracticing);

  const chooseSection = (next: Section) => {
    if (next === 'toeic' || next === 'youtube') setLastDictationSource(next);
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

  // the list of tests or videos shares one frame with the heading above it, which also keeps it readable over the background
  const framed = !insideTest && (section === 'toeic' || section === 'youtube');

  // which list of lessons: a choice inside 'Nghe chép', so it sits with the list it filters, below the page tabs
  const sourcePill = mode === 'dictation' ? (
    <div role="tablist" aria-label="Nguồn bài nghe chép" className="inline-flex gap-1 rounded-full bg-[var(--bg-subtle)] p-1">
      {DICTATION_SOURCES.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={section === id}
          onClick={() => chooseSection(id)}
          className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
            section === id ? 'bg-[var(--brand-light)] text-[var(--brand-text)] ring-1 ring-[var(--brand)]/40' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ))}
    </div>
  ) : null;

  return (
    // the bottom padding keeps the last row clear of the floating chat button
    <div className="pb-24 animate-fade-up">
      <div className={framed ? 'space-y-5 rounded-2xl bg-[var(--bg-card)]/75 p-5 backdrop-blur-sm' : 'space-y-4'}>
      {!insideTest && (
      <header className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${framed ? 'border-b border-[var(--border)]' : 'rounded-2xl bg-[var(--bg-card)]/75 px-5 py-3 backdrop-blur-sm'}`}>
        <div className={framed ? 'pb-3' : ''}>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Luyện nghe
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {mode === 'summary'
              ? 'Nghe trọn đoạn hội thoại rồi tóm tắt lại ý chính bằng tiếng Việt hoặc tiếng Anh.'
              : 'Chép chính tả hoặc nói theo, từng câu một.'}
          </p>
        </div>
          <div role="tablist" aria-label="Chế độ luyện nghe" className="inline-flex max-w-full shrink-0 gap-6 self-start overflow-x-auto hide-scrollbar sm:self-end">
            {MODES.map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => chooseSection(id === 'summary' ? 'summary' : lastDictationSource)}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-1 text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${
                    active ? 'border-[var(--brand)] text-[var(--brand-text)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              );
            })}
          </div>
      </header>
      )}

      <div role="tabpanel">
        {section === 'toeic' && (
          <EnglishOnly what="đề nghe chép">
          <div className="space-y-5">
            {resume && <ResumeCard saved={resume} onContinue={() => carryOn(resume)} onForget={forget} />}
            <ToeicBrowser progress={progress} nav={toeicNav} onNavChange={setToeicNav} onStart={start} toolbar={sourcePill} />
          </div>
          </EnglishOnly>
        )}
        {section === 'youtube' && (
          <>
            <YouTubeLesson onPracticingChange={setYoutubePracticing} toolbar={sourcePill} />
          </>
        )}
        {section === 'summary' && <SummaryPractice />}
      </div>
      </div>
    </div>
  );
}
