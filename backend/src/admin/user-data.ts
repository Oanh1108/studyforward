import { In, type EntityManager, type EntityTarget } from 'typeorm';
import { PasswordResetToken } from '../auth/password-reset-token.entity.js';
import { CoursePlaylistAccess, CourseVideoWatch } from '../courses/course-video.entity.js';
import { UserLessonProgress } from '../courses/user-lesson-progress.entity.js';
import { DictationProgress } from '../dictation/dictation-progress.entity.js';
import { FocusSession } from '../focus/focus.entity.js';
import {
  LearningPath,
  LearningPathItem,
  LearningPathProgress,
  LearningPathSection,
} from '../learning-paths/learning-path.entity.js';
import { UserVideoLesson } from '../media/media.entity.js';
import { StudyNote } from '../notes/note.entity.js';
import { PlacementTestResult } from '../placement-test/placement-test-result.entity.js';
import { SpeakingHistory } from '../speaking/speaking-history.entity.js';
import { TodoItem } from '../todos/todo.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { UserPresence } from '../users/user-presence.entity.js';
import { CustomVocabulary } from '../vocabulary/custom-vocabulary.entity.js';
import { VocabularyFolder } from '../vocabulary/vocabulary-folder.entity.js';
import { VocabularyStudySession } from '../vocabulary/vocabulary-study-session.entity.js';

/**
 * Tables that keep a plain `userId` with no foreign key, so the database never removes them
 * with the account. Rows that do cascade (user_vocabularies, speaking_sessions, study_boards)
 * are not listed. A new table with a `userId` belongs here.
 */
export const USER_OWNED: EntityTarget<{ userId: number }>[] = [
  PasswordResetToken,
  CourseVideoWatch,
  CoursePlaylistAccess,
  UserLessonProgress,
  DictationProgress,
  FocusSession,
  LearningPathProgress,
  UserVideoLesson,
  StudyNote,
  PlacementTestResult,
  SpeakingHistory,
  TodoItem,
  UserActivityLog,
  UserPresence,
  CustomVocabulary,
  VocabularyFolder,
  VocabularyStudySession,
];

/** Removes everything a learner owns, inside the caller's transaction. */
export async function purgeUserData(manager: EntityManager, userId: number): Promise<void> {
  const pathIds = (await manager.find(LearningPath, { where: { userId }, select: { id: true } })).map((p) => p.id);
  if (pathIds.length) {
    const sectionIds = (
      await manager.find(LearningPathSection, { where: { pathId: In(pathIds) }, select: { id: true } })
    ).map((s) => s.id);
    if (sectionIds.length) await manager.delete(LearningPathItem, { sectionId: In(sectionIds) });
    await manager.delete(LearningPathSection, { pathId: In(pathIds) });
    await manager.delete(LearningPath, { id: In(pathIds) });
  }
  for (const entity of USER_OWNED) {
    await manager.delete(entity, { userId });
  }
}
