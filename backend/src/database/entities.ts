import { CourseVideo, CourseVideoWatch, CourseVideoProgress, CoursePlaylistAccess } from '../courses/course-video.entity.js';
import { ListeningLesson } from '../library/listening-lesson.entity.js';
import { LibraryVideo } from '../library/library-video.entity.js';
import { CommunicationScenario } from '../communication/communication-scenario.entity.js';
import { User } from '../users/user.entity.js';
import { UserActivityLog } from '../users/user-activity-log.entity.js';
import { UserPresence } from '../users/user-presence.entity.js';
import { Vocabulary } from '../vocabulary/vocabulary.entity.js';
import { UserVocabulary } from '../vocabulary/user-vocabulary.entity.js';
import { CustomVocabulary } from '../vocabulary/custom-vocabulary.entity.js';
import { VocabularyFolder } from '../vocabulary/vocabulary-folder.entity.js';
import { VocabularyStudySession } from '../vocabulary/vocabulary-study-session.entity.js';
import { AdminLog } from '../admin/admin-log.entity.js';
import { SiteSetting } from '../admin/site-setting.entity.js';
import { Lesson } from '../courses/lesson.entity.js';
import { UserLessonProgress } from '../courses/user-lesson-progress.entity.js';
import { SpeakingPrompt } from '../speaking/speaking-prompt.entity.js';
import { SpeakingHistory } from '../speaking/speaking-history.entity.js';
import { SpeakingSession } from '../speaking/speaking-session.entity.js';
import { PasswordResetToken } from '../auth/password-reset-token.entity.js';
import { PlacementTestResult } from '../placement-test/placement-test-result.entity.js';
import { UserVideoLesson, YoutubeTranscriptCache } from '../media/media.entity.js';
import { LearningPath, LearningPathSection, LearningPathItem, LearningPathProgress } from '../learning-paths/learning-path.entity.js';
import { StudyNote } from '../notes/note.entity.js';
import { TodoItem } from '../todos/todo.entity.js';
import { DictationProgress } from '../dictation/dictation-progress.entity.js';
import { FocusSession } from '../focus/focus.entity.js';
import { StudyBoard } from '../study-boards/study-board.entity.js';
import { Companion, CompanionItem } from '../companion/companion.entity.js';
import { Farm } from '../farm/farm.entity.js';
import { TutorAttachment, TutorConversation } from '../tutor/tutor.entity.js';
import { CommunityMessage, CommunityReaction, DirectMessage, Friendship, MessageFile } from '../messaging/messaging.entity.js';
import { StudyGroup, StudyGroupMember } from '../study-groups/study-group.entity.js';
import { VideoPractice } from '../video-practice/video-practice.entity.js';

/**
 * Every table the app owns. The running server and the migration tool both read this list, so a table is added in
 * one place. (exam.entity.ts and question.entity.ts are not listed: nothing uses them, and the live schema has no such tables.)
 */
export const ENTITIES = [
  User,
  UserActivityLog,
  UserPresence,
  Vocabulary,
  UserVocabulary,
  CustomVocabulary,
  VocabularyFolder,
  VocabularyStudySession,
  AdminLog,
  SiteSetting,
  Lesson,
  UserLessonProgress,
  CourseVideo,
  CourseVideoWatch,
  CourseVideoProgress,
  CoursePlaylistAccess,
  ListeningLesson,
  LibraryVideo,
  CommunicationScenario,
  SpeakingPrompt,
  SpeakingHistory,
  SpeakingSession,
  PasswordResetToken,
  PlacementTestResult,
  UserVideoLesson,
  YoutubeTranscriptCache,
  LearningPath,
  LearningPathSection,
  LearningPathItem,
  LearningPathProgress,
  StudyNote,
  TodoItem,
  DictationProgress,
  FocusSession,
  StudyBoard,
  Companion,
  CompanionItem,
  Farm,
  TutorConversation,
  TutorAttachment,
  Friendship,
  DirectMessage,
  CommunityMessage,
  CommunityReaction,
  MessageFile,
  StudyGroup,
  StudyGroupMember,
  VideoPractice,
];
