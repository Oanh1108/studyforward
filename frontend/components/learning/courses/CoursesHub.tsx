"use client";

import React, { useEffect } from 'react';
import { BookOpen, Video } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { useSessionState } from '@/lib/sessionState';
import { OPEN_LESSON_KEY } from '@/lib/learningPathItem';
import { CoursesView } from '../CoursesView';
import { focusRing } from '../dictation/PracticeParts';
import type { Lesson } from '../types';
import { ToeicVideoCourse } from './ToeicVideoCourse';

type Section = 'levels' | 'video';
const sanitizeSection = (raw: unknown): Section | undefined => (raw === 'levels' || raw === 'video' ? raw : undefined);

/** The Courses page: lessons by level, and the TOEIC correction videos. */
export function CoursesHub({ onStartLesson }: { onStartLesson: (lesson: Lesson) => void }) {
  const { currentLanguage } = useAuth();
  const [section, setSection, restored] = useSessionState<Section>('courses:section', 'levels', sanitizeSection);
  // a link or a reload of /courses?video=… goes straight to the videos
  useEffect(() => {
    if (!restored) return;
    if (new URLSearchParams(window.location.search).has('video')) setSection('video');
    // a learning path step that opens a lesson needs the lessons by level, even if the videos were open last time
    try {
      if (window.sessionStorage.getItem(OPEN_LESSON_KEY)) setSection('levels');
    } catch {
      /* no storage */
    }
  }, [restored, setSection]);
  if (!restored) return <div className="min-h-96" aria-busy="true" />;
  // TOEIC is an English test
  const showVideos = currentLanguage === 'en';

  const modeSwitcher = showVideos ? (
    <div
      role="tablist"
      aria-label="Loại khóa học"
      className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--bg-card)] p-1 self-start sm:self-auto shrink-0 max-sm:w-full"
    >
      {([
        ['levels', 'Bài học theo cấp độ', BookOpen],
        ['video', 'Video TOEIC', Video],
      ] as const).map(([id, name, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={section === id}
          onClick={() => setSection(id)}
          className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold cursor-pointer max-sm:min-w-0 max-sm:flex-1 max-sm:shrink max-sm:justify-center max-sm:px-2 max-sm:text-xs ${focusRing} ${
            section === id
              ? 'bg-[var(--brand)] text-[var(--text-inverse)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0 max-sm:hidden" aria-hidden="true" /> {name}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      {showVideos && section === 'video' ? (
        <ToeicVideoCourse onBackToLevels={() => setSection('levels')} modeSwitcher={modeSwitcher} />
      ) : (
        <CoursesView onStartLesson={onStartLesson} modeSwitcher={modeSwitcher} />
      )}
    </div>
  );
}
