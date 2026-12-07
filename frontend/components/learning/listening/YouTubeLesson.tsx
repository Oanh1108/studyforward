"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mediaApi } from '@/lib/mediaApi';
import { extractYouTubeId, parseTranscript, type TranscriptSegment, type VideoLessonData } from '@/lib/youtubeUtils';
import { readSession, writeSession } from '@/lib/sessionState';
import {
  DEFAULT_TITLE, loadRun, resumePosition, sanitizeYouTubeLesson, saveRun, tally, toLessonSegments,
  type LessonResults, type SavedYouTubeLesson,
} from '@/lib/youtubeLessonState';
import { currentOwner } from '@/lib/dictation/owner';
import { errorMessage } from '@/lib/errors';
import { watchUrl, type LibraryVideo } from '@/lib/listening/library';
import { PracticeSummary } from '../dictation/PracticeSummary';
import { YouTubeSetup } from './YouTubeSetup';
import { YouTubePractice } from './YouTubePractice';

const LESSON_STORAGE_KEY = 'dictation:youtube-lesson';
const owner = () => currentOwner(window.localStorage, window.sessionStorage);
const allOf = (count: number) => Array.from({ length: count }, (_, i) => i);

export function YouTubeLesson({ initialMode = 'dictation', onPracticingChange }: { initialMode?: 'dictation' | 'shadowing'; onPracticingChange?: (practicing: boolean) => void }) {
  const [lesson, setLesson] = useState<SavedYouTubeLesson>(() => sanitizeYouTubeLesson({}, initialMode)!);
  const update = useCallback((patch: Partial<SavedYouTubeLesson> | ((l: SavedYouTubeLesson) => Partial<SavedYouTubeLesson>)) => {
    setLesson((l) => ({ ...l, ...(typeof patch === 'function' ? patch(l) : patch) }));
  }, []);
  const { practiceType, videoUrl, videoId, rawTranscript, segments, lessonTitle, mode, queue, position, results, answers } = lesson;
  const title = lessonTitle.trim() || DEFAULT_TITLE;

  const [isFetching, setIsFetching] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [savedLessons, setSavedLessons] = useState<VideoLessonData[]>([]);
  const [saveError, setSaveError] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  const practicing = mode !== 'setup';
  // Lets the page around us make room (hide its title and tabs) while a lesson is running
  useEffect(() => {
    onPracticingChange?.(practicing);
    return () => onPracticingChange?.(false);
  }, [practicing, onPracticingChange]);

  const loadSavedLessons = useCallback(async () => {
    try {
      const data = await mediaApi.getUserVideos();
      setSavedLessons(Array.isArray(data) ? data : []);
    } catch {
      console.warn('Could not load saved videos');
    }
  }, []);
  useEffect(() => {
    loadSavedLessons();
  }, [loadSavedLessons]);

  /** Saves the lesson to the account. Scores are only sent once there are some, so an earlier result is not wiped. */
  const persist = useCallback(
    async (id: string, name: string, list: TranscriptSegment[], score?: LessonResults) => {
      const counted = score ? tally(score) : undefined;
      try {
        await mediaApi.saveVideoLesson({
          youtubeVideoId: id,
          title: name,
          transcriptData: JSON.stringify(list),
          scoreCorrect: counted?.correct,
          scoreTotal: counted?.total,
        });
        setSaveError(false);
        await loadSavedLessons();
      } catch {
        setSaveError(true);
      }
    },
    [loadSavedLessons],
  );

  // A reload brings the lesson back where it was (setup, which sentence, results); kept per browser tab
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const saved = sanitizeYouTubeLesson(readSession(LESSON_STORAGE_KEY), initialMode);
    if (saved) setLesson(saved);
    setRestored(true);
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Set when the run ends: the score is saved after the last sentence's result has reached the state.
  const scorePending = useRef(false);
  useEffect(() => {
    if (!restored) return;
    writeSession(LESSON_STORAGE_KEY, lesson);
    if (!lesson.videoId || lesson.mode === 'setup') return;
    // The run is also kept beyond this tab; once every sentence has a result there is nothing left to resume.
    const complete = Object.keys(lesson.results).length >= lesson.segments.length;
    saveRun(window.localStorage, owner(), lesson.videoId, complete ? {} : lesson.results);
    if (lesson.mode === 'result' && scorePending.current) {
      scorePending.current = false;
      persist(lesson.videoId, lesson.lessonTitle.trim() || DEFAULT_TITLE, lesson.segments, lesson.results);
    }
  }, [restored, lesson, persist]);

  const begin = (id: string, name: string, list: TranscriptSegment[]) => {
    const earlier = loadRun(window.localStorage, owner(), id, list.length);
    update({
      videoId: id,
      lessonTitle: name,
      segments: list,
      mode: 'practice',
      queue: allOf(list.length),
      position: resumePosition(earlier, list.length),
      results: earlier,
      answers: {},
    });
  };

  const requestRef = useRef(0);
  const handleStartSetup = async () => {
    const id = extractYouTubeId(videoUrl);
    if (!id) return;
    setFetchError(null);

    // Subtitles pasted by hand win over fetching them.
    if (rawTranscript.trim()) {
      const parsed = parseTranscript(rawTranscript);
      if (parsed.length === 0) {
        setFetchError('Không đọc được phụ đề bạn dán. Mỗi mốc thời gian một dòng, chữ ở dòng dưới.');
        return;
      }
      begin(id, lessonTitle.trim(), parsed);
      persist(id, title, parsed);
      return;
    }

    const request = ++requestRef.current;
    setOpening(null);
    setIsFetching(true);
    try {
      const res = await mediaApi.fetchTranscript(id);
      if (request !== requestRef.current) return; // the link was changed while waiting
      const list = toLessonSegments(res.segments);
      if (!res.success || list.length === 0) throw new Error('Không lấy được phụ đề tự động cho video này.');
      begin(id, lessonTitle.trim(), list);
      persist(id, title, list);
    } catch (err) {
      if (request !== requestRef.current) return;
      setFetchError(errorMessage(err, 'Không lấy được phụ đề tự động cho video này.'));
      setShowManualInput(true);
    } finally {
      if (request === requestRef.current) setIsFetching(false);
    }
  };

  /** A ready-made video: no link to paste, straight into practice. */
  const openLibraryVideo = async (video: LibraryVideo) => {
    const request = ++requestRef.current;
    setIsFetching(false);
    setLibraryError(null);
    setOpening(video.id);
    try {
      const res = await mediaApi.fetchTranscript(video.id);
      if (request !== requestRef.current) return;
      const list = toLessonSegments(res.segments);
      if (!res.success || list.length === 0) throw new Error('Không lấy được phụ đề của video này.');
      update({ videoUrl: watchUrl(video.id), rawTranscript: '' });
      begin(video.id, video.title, list);
      persist(video.id, video.title, list);
    } catch (err) {
      if (request !== requestRef.current) return;
      setLibraryError(`${errorMessage(err, 'Không lấy được phụ đề của video này.')} Bạn thử video khác nhé.`);
    } finally {
      if (request === requestRef.current) setOpening(null);
    }
  };

  const cancelFetch = useCallback(() => {
    requestRef.current++;
    setIsFetching(false);
    setOpening(null);
    setFetchError(null);
  }, []);

  const changeUrl = (url: string) => {
    setFetchError(null);
    // Pasted subtitles and the title belong to one video: a different link starts clean.
    const before = extractYouTubeId(videoUrl);
    const other = !!before && extractYouTubeId(url) !== before;
    if (other) {
      requestRef.current++;
      setIsFetching(false);
      setOpening(null);
    }
    update(other ? { videoUrl: url, rawTranscript: '', lessonTitle: '' } : { videoUrl: url });
  };

  const selectSavedLesson = (saved: VideoLessonData) => {
    const list = toLessonSegments(saved.transcriptData);
    if (list.length === 0) {
      setFetchError('Bài đã lưu này không còn phụ đề đọc được. Hãy tạo lại từ link video.');
      return;
    }
    setFetchError(null);
    // a video still loading must not replace the lesson just picked
    requestRef.current++;
    setOpening(null);
    setIsFetching(false);
    begin(saved.youtubeVideoId, saved.title, list);
  };

  const deleteSavedLesson = async (saved: VideoLessonData) => {
    if (saved.id === undefined) return;
    try {
      await mediaApi.deleteVideoLesson(saved.id);
      saveRun(window.localStorage, owner(), saved.youtubeVideoId, {});
      setSavedLessons((list) => list.filter((l) => l.id !== saved.id));
    } catch {
      setFetchError('Chưa xóa được bài học. Kiểm tra mạng rồi thử lại.');
    }
  };

  // The video's own name is used when the learner gave none.
  const handleVideoTitle = useCallback(
    (name: string) => {
      if (!videoId || (lessonTitle.trim() && lessonTitle.trim() !== DEFAULT_TITLE)) return;
      update({ lessonTitle: name });
      persist(videoId, name, segments);
    },
    [videoId, lessonTitle, segments, update, persist],
  );

  const finish = () => {
    scorePending.current = true;
    update({ mode: 'result' });
  };

  const toSetup = () => {
    update({ mode: 'setup', rawTranscript: '' });
    loadSavedLessons();
  };

  if (!restored) return null; // until the saved lesson is applied, so the setup form does not flash

  if (mode === 'setup') {
    return (
      <YouTubeSetup
        practiceType={practiceType}
        onPracticeTypeChange={(type) => update({ practiceType: type })}
        videoUrl={videoUrl}
        onVideoUrlChange={changeUrl}
        lessonTitle={lessonTitle}
        onLessonTitleChange={(name) => update({ lessonTitle: name })}
        showManualInput={showManualInput}
        onToggleManualInput={() => setShowManualInput((v) => !v)}
        rawTranscript={rawTranscript}
        onRawTranscriptChange={(text) => update({ rawTranscript: text })}
        isFetching={isFetching}
        fetchError={fetchError}
        onSubmit={handleStartSetup}
        onCancelFetch={cancelFetch}
        openingVideo={opening}
        libraryError={libraryError}
        onOpenLibraryVideo={openLibraryVideo}
        savedLessons={savedLessons}
        onSelectSaved={selectSavedLesson}
        onDeleteSaved={deleteSavedLesson}
        runCount={(saved) => Object.keys(loadRun(window.localStorage, owner(), saved.youtubeVideoId, toLessonSegments(saved.transcriptData).length)).length}
        segmentCount={(saved) => toLessonSegments(saved.transcriptData).length}
      />
    );
  }

  const warning = saveError && (
    <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      Chưa lưu được bài học vào tài khoản. Tiến độ vẫn được giữ trên trình duyệt này.
    </p>
  );

  if (mode === 'result') {
    const practised = queue.filter((i) => results[i] !== undefined);
    const restart = (indexes: number[]) =>
      update((l) => ({
        mode: 'practice',
        queue: indexes,
        position: 0,
        results: Object.fromEntries(Object.entries(l.results).filter(([i]) => !indexes.includes(Number(i)))),
        answers: Object.fromEntries(Object.entries(l.answers).filter(([i]) => !indexes.includes(Number(i)))),
      }));
    return (
      <>
        {warning}
        <PracticeSummary
          title={title}
          subtitle={`${practised.length}/${segments.length} đoạn đã làm`}
          queue={practised.map((i) => ({ id: String(i), text: segments[i].text }))}
          outcomes={practised.map((i) => ({ segmentId: String(i), score: results[i] }))}
          selfRated={practiceType === 'shadowing'}
          onExit={toSetup}
          onRestartAll={() => restart(allOf(segments.length))}
          onRestartWeak={(weak) => restart(weak.map((s) => Number(s.id)))}
        />
      </>
    );
  }

  return (
    <>
      {warning}
      <YouTubePractice
        videoId={videoId!}
        title={title}
        type={practiceType}
        segments={segments}
        queue={queue}
        position={position}
        results={results}
        answers={answers}
        onAnswer={(i, text) => update((l) => ({ answers: { ...l.answers, [i]: text } }))}
        onResult={(i, score) => update((l) => ({ results: { ...l.results, [i]: score } }))}
        onMove={(p) => update({ position: Math.min(Math.max(p, 0), queue.length - 1) })}
        onFinish={finish}
        onExit={toSetup}
        onVideoTitle={handleVideoTitle}
      />
    </>
  );
}
