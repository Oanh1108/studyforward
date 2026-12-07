"use client";

import React, { useEffect, useState } from 'react';
import { Headphones, MonitorPlay, Play, X } from 'lucide-react';
import { clearResume, loadResume, type ResumablePractice } from '@/lib/dictation/session';
import { currentOwner } from '@/lib/dictation/owner';
import { practiceStorageKey, sanitizeActivePractice, sanitizeToeicNav, type ActivePractice } from '@/lib/dictation/persisted';
import { clearSession, useSessionState, writeSession } from '@/lib/sessionState';
import { YouTubeLesson } from '../listening/YouTubeLesson';
import { PracticeSession } from './PracticeSession';
import { focusRing } from './PracticeParts';
import { ToeicBrowser, type ToeicNav } from './ToeicBrowser';
import { usePracticeProgress } from './usePracticeProgress';
import type { PracticeSpec } from './types';

type Section = 'toeic' | 'youtube';

const SECTIONS: { id: Section; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'toeic', label: 'Đề TOEIC', icon: Headphones },
  { id: 'youtube', label: 'YouTube', icon: MonitorPlay },
];

const sanitizeSection = (raw: unknown): Section | undefined => (raw === 'toeic' || raw === 'youtube' ? raw : undefined);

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
  // Where the user is (tab, test, running session) is kept per browser tab, so a reload brings the page back as it was.
  const [section, setSection, sectionRestored] = useSessionState<Section>('dictation:section', 'toeic', sanitizeSection);
  const [session, setSession, sessionRestored] = useSessionState<ActivePractice | null>('dictation:session', null, sanitizeActivePractice);
  const [toeicNav, setToeicNav, navRestored] = useSessionState<ToeicNav>('dictation:toeic-nav', { testId: null, part: 1 }, sanitizeToeicNav);
  const [youtubePracticing, setYoutubePracticing] = useState(false);
  // Inside a test the page title and source tabs make way for the test itself.
  const insideTest = (section === 'toeic' && toeicNav.testId !== null) || (section === 'youtube' && youtubePracticing);
  const { progress, record } = usePracticeProgress();
  // A session left half way, read again every time the lists come back into view.
  const [resume, setResume] = useState<ResumablePractice | null>(null);
  useEffect(() => {
    if (!session) setResume(loadResume(window.localStorage, currentOwner(window.localStorage, window.sessionStorage)));
  }, [session]);

  // Wait for the saved position, so the page does not flash the first tab before jumping to where the user was.
  if (!sectionRestored || !sessionRestored || !navRestored) return <div className="min-h-96" aria-busy="true" />;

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
    <div className="space-y-6 animate-fade-up">
      {!insideTest && (
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Nghe chép chính tả</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Luyện nghe chủ động từng câu và chép lại chuẩn xác để bứt phá phản xạ nghe.
          </p>
        </div>

        <div role="tablist" aria-label="Nguồn bài luyện" className="inline-flex max-w-full shrink-0 gap-1 self-start overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1 hide-scrollbar sm:self-auto">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => setSection(id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--brand)] ${
                section === id ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </header>
      )}

      <div role="tabpanel">
        {section === 'toeic' && (
          <div className="space-y-5">
            {resume && <ResumeCard saved={resume} onContinue={() => carryOn(resume)} onForget={forget} />}
            <ToeicBrowser progress={progress} nav={toeicNav} onNavChange={setToeicNav} onStart={start} />
          </div>
        )}
        {section === 'youtube' && <YouTubeLesson onPracticingChange={setYoutubePracticing} />}
      </div>
    </div>
  );
}
