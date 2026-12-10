"use client";

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/authContext';
import { OPEN_LESSON_KEY } from '@/lib/learningPathItem';
import { CoursesView } from '../CoursesView';
import type { Lesson } from '../types';
import { ToeicVideoCourse } from './ToeicVideoCourse';

/** The Courses page: shows TOEIC correction videos directly for English learners. */
export function CoursesHub({ onStartLesson }: { onStartLesson: (lesson: Lesson) => void }) {
  const { currentLanguage } = useAuth();
  const [openFromPath, setOpenFromPath] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(OPEN_LESSON_KEY)) setOpenFromPath(true);
    } catch {
      /* no storage */
    }
  }, []);

  if (currentLanguage !== 'en' || openFromPath) {
    return <CoursesView onStartLesson={onStartLesson} />;
  }

  return <ToeicVideoCourse />;
}
