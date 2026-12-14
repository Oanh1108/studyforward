"use client";

import { FarmGame } from '@/components/learning/farm/FarmGame';
import { LearningPlatformApp } from '@/components/learning/LearningPlatformApp';

/** The study farm has its own address; in the menu it belongs to the focus playground. */
export default function Page() {
  return <LearningPlatformApp initialTab="focus" focusContent={<FarmGame />} />;
}
