"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mediaApi } from '@/lib/mediaApi';
import { extractYouTubeId, parseTranscript, type TranscriptSegment, type VideoLessonData } from '@/lib/youtubeUtils';
import { readSession, writeSession } from '@/lib/sessionState';
import {
  DEFAULT_TITLE, loadAnswers, loadRun, resumePosition, sanitizeYouTubeLesson, saveRun, tally, toLessonSegments,
  type LessonResults, type SavedYouTubeLesson,
} from '@/lib/youtubeLessonState';
import { currentOwner } from '@/lib/dictation/owner';
import { clearJump, pendingJump, sentenceForNote } from '@/lib/dictation/noteJump';
import { Loader2 } from 'lucide-react';
import { errorMessage } from '@/lib/errors';
import { watchUrl, type LibraryVideo } from '@/lib/listening/library';
import { SPLITS, runId, splitSegments, type Split } from '@/lib/listening/split';
import { PracticeSummary } from '../dictation/PracticeSummary';
import { NotedWords } from '../notes/NoteAudio';
import { ReplayClip } from './ReplayClip';
import { YouTubeSetup } from './YouTubeSetup';
import { YouTubePractice } from './YouTubePractice';

const LESSON_STORAGE_KEY = 'dictation:youtube-lesson';
const lastKey = (account: string) => `dictation:youtube-last:${account}`;
const owner = () => currentOwner(window.localStorage, window.sessionStorage);
/** Practice always stops at the end of a sentence. */
const preferredSplit = (): Split => 'sentence';
/** Typing a sentence and saying it are different work, so each kind of practice keeps its own progress. */
const progressKey = (videoId: string, split: Split, type: string) => runId(videoId, split) + (type === 'shadowing' ? '#shadow' : '');
const forgetRuns = (videoId: string) => {
  for (const s of SPLITS) for (const type of ['dictation', 'shadowing']) saveRun(window.localStorage, owner(), progressKey(videoId, s.id, type), {});
};
const allOf = (count: number) => Array.from({ length: count }, (_, i) => i);

export function YouTubeLesson({ initialMode = 'dictation', onPracticingChange, toolbar }: { initialMode?: 'dictation' | 'shadowing'; onPracticingChange?: (practicing: boolean) => void; toolbar?: React.ReactNode }) {
  const [lesson, setLesson] = useState<SavedYouTubeLesson>(() => sanitizeYouTubeLesson({}, initialMode)!);
  const update = useCallback((patch: Partial<SavedYouTubeLesson> | ((l: SavedYouTubeLesson) => Partial<SavedYouTubeLesson>)) => {
    setLesson((l) => ({ ...l, ...(typeof patch === 'function' ? patch(l) : patch) }));
  }, []);
  useEffect(() => {
    update({ practiceType: initialMode });
  }, [initialMode, update]);
  const { practiceType, videoUrl, videoId, rawTranscript, segments, source, split, lessonTitle, mode, queue, position, results, answers } = lesson;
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

  /** The account already holds this lesson with these captions and this title: sending them again changes nothing. */
  const alreadySaved = (id: string, name: string, list: TranscriptSegment[]) => {
    const before = savedLessons.find((v) => v.youtubeVideoId === id);
    const words = (captions: TranscriptSegment[]) => captions.map((s) => s.text.trim()).join('\n');
    const timed = (captions: TranscriptSegment[]) => captions.some((s) => s.words?.length);
    const kept = before ? toLessonSegments(before.transcriptData) : [];
    // a copy kept before word times existed is replaced, so the sentences stop where they are spoken
    return !!before && before.title === name && words(kept) === words(list) && (timed(kept) || !timed(list));
  };

  // A reload brings the lesson back where it was (setup, which sentence, results); kept per browser tab
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const saved = sanitizeYouTubeLesson(readSession(LESSON_STORAGE_KEY), initialMode);
    if (saved) {
      setLesson(saved.mode === 'setup' ? { ...saved, practiceType: initialMode } : saved);
    }
    setRestored(true);
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A lesson started before word times were kept (restored tab, saved copy) gets them from the server once, so its sentences stop where they end.
  const upgraded = useRef<string | null>(null);
  useEffect(() => {
    if (!restored || !lesson.videoId || lesson.mode === 'setup') return;
    if (lesson.source.some((s) => s.words?.length) || upgraded.current === lesson.videoId) return;
    const id = lesson.videoId;
    const title = lesson.lessonTitle.trim() || DEFAULT_TITLE;
    upgraded.current = id;
    mediaApi
      .fetchTranscript(id)
      .then((res) => {
        const list = res.success ? toLessonSegments(res.segments) : [];
        if (!list.some((s) => s.words?.length)) return;
        update((l) => {
          if (l.videoId !== id) return {};
          const segments = splitSegments(list, l.split);
          // sentence numbers carry the results: a different count is only safe before anything was answered
          if (segments.length !== l.segments.length) {
            if (Object.keys(l.results).length) return {};
            return { source: list, segments, queue: allOf(segments.length), position: 0 };
          }
          return { source: list, segments };
        });
        persist(id, title, list);
      })
      .catch(() => undefined);
    // update is stable enough for a one-off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored, lesson.videoId, lesson.mode, persist]);
  // Set when the run ends: the score is saved after the last sentence's result has reached the state.
  const scorePending = useRef(false);
  useEffect(() => {
    if (!restored) return;
    writeSession(LESSON_STORAGE_KEY, lesson);
    if (!lesson.videoId || lesson.mode === 'setup') return;
    // The run is also kept beyond this tab; once every sentence has a result there is nothing left to resume.
    const complete = Object.keys(lesson.results).length >= lesson.segments.length;
    saveRun(window.localStorage, owner(), progressKey(lesson.videoId, lesson.split, lesson.practiceType), complete ? {} : lesson.results, lesson.answers);
    if (lesson.mode === 'result' && scorePending.current) {
      scorePending.current = false;
      // the score on the account is the dictation one
      persist(lesson.videoId, lesson.lessonTitle.trim() || DEFAULT_TITLE, lesson.source, lesson.practiceType === 'dictation' ? lesson.results : undefined);
    }
  }, [restored, lesson, persist]);

  /** Starts a lesson where it was left, or on the sentence a note was written on (`noteAt`, in seconds). */
  const begin = (id: string, name: string, captions: TranscriptSegment[], noteAt?: number) => {
    try {
      window.localStorage.setItem(lastKey(owner()), id);
    } catch {
      /* "học tiếp" then offers the first unfinished lesson */
    }
    const noted = noteAt === undefined ? null : sentenceForNote(captions, preferredSplit(), noteAt);
    const chosen = noted?.split ?? preferredSplit();
    const list = noted?.segments ?? splitSegments(captions, chosen);
    const activeType = noted ? 'dictation' : initialMode;
    const run = progressKey(id, chosen, activeType);
    const earlier = loadRun(window.localStorage, owner(), run, list.length);
    // the noted sentence is to be typed again
    if (noted) delete earlier[noted.index];
    update({
      videoId: id,
      lessonTitle: name,
      source: captions,
      split: chosen,
      segments: list,
      mode: 'practice',
      queue: allOf(list.length),
      position: noted?.index ?? resumePosition(earlier, list.length),
      results: earlier,
      answers: loadAnswers(window.localStorage, owner(), run, earlier),
      practiceType: activeType,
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
      // different subtitles mean different sentences: scores kept by sentence number would land on the wrong ones
      const before = savedLessons.find((v) => v.youtubeVideoId === id);
      const words = (list: TranscriptSegment[]) => list.map((s) => s.text.trim()).join('\n');
      const replaced = !!before && words(toLessonSegments(before.transcriptData)) !== words(parsed);
      if (replaced) forgetRuns(id);
      begin(id, lessonTitle.trim(), parsed);
      persist(id, title, parsed, replaced ? {} : undefined);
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
      if (!alreadySaved(id, title, list)) persist(id, title, list);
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
      if (!alreadySaved(video.id, video.title, list)) persist(video.id, video.title, list);
    } catch (err) {
      if (request !== requestRef.current) return;
      setLibraryError(`${errorMessage(err, 'Không lấy được phụ đề của video này.')} Bạn thử video khác nhé.`);
    } finally {
      if (request === requestRef.current) setOpening(null);
    }
  };

  // already true when arriving from a note, so the lesson left open does not flash up first
  const [jumping, setJumping] = useState(() => pendingJump()?.type === 'video');

  /** Arriving from the Notes page: open that video on the sentence the note is about. */
  const openNote = async (videoId: string, at: number) => {
    // already open in this tab: only move, keeping what was typed
    if (lesson.videoId === videoId && lesson.segments.length) {
      const { split: cut, segments: list, index } = sentenceForNote(lesson.source, lesson.split, at);
      const same = cut === lesson.split && lesson.practiceType === 'dictation';
      const run = progressKey(videoId, cut, 'dictation');
      const results = same ? lesson.results : loadRun(window.localStorage, owner(), run, list.length);
      update({
        mode: 'practice',
        practiceType: 'dictation',
        split: cut,
        segments: list,
        queue: allOf(list.length),
        position: index,
        results,
        answers: same ? lesson.answers : loadAnswers(window.localStorage, owner(), run, results),
      });
      setJumping(false);
      return;
    }
    const request = ++requestRef.current;
    setJumping(true);
    setLibraryError(null);
    try {
      const saved = (await mediaApi.getUserVideos().catch(() => [])) as VideoLessonData[];
      const mine = Array.isArray(saved) ? saved.find((v) => v.youtubeVideoId === videoId) : undefined;
      let list = mine ? toLessonSegments(mine.transcriptData) : [];
      if (list.length === 0) {
        const res = await mediaApi.fetchTranscript(videoId);
        list = res.success ? toLessonSegments(res.segments) : [];
      }
      if (request !== requestRef.current) return;
      if (list.length === 0) throw new Error('Không lấy được phụ đề của video này.');
      const name = mine?.title ?? '';
      update({ videoUrl: watchUrl(videoId), rawTranscript: '' });
      begin(videoId, name, list, at);
      if (!mine) persist(videoId, name || DEFAULT_TITLE, list);
    } catch (err) {
      if (request !== requestRef.current) return;
      update({ mode: 'setup' });
      setLibraryError(`Chưa mở được video của ghi chú. ${errorMessage(err, '')}`.trim());
    } finally {
      if (request === requestRef.current) setJumping(false);
    }
  };

  useEffect(() => {
    if (!restored) return;
    const jump = pendingJump();
    if (jump?.type !== 'video') return;
    clearJump();
    openNote(jump.videoId, jump.at);
    // once, after the lesson of this tab is back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored]);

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
      forgetRuns(saved.youtubeVideoId);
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
      persist(videoId, name, source);
    },
    [videoId, lessonTitle, source, update, persist],
  );

  const finish = () => {
    scorePending.current = true;
    update({ mode: 'result' });
  };

  /** Clears the given sentences and goes through just those. */
  const retype = (indexes: number[]) =>
    update((l) => ({
      mode: 'practice',
      queue: indexes,
      position: 0,
      results: Object.fromEntries(Object.entries(l.results).filter(([i]) => !indexes.includes(Number(i)))),
      answers: Object.fromEntries(Object.entries(l.answers).filter(([i]) => !indexes.includes(Number(i)))),
    }));

  /** One sentence again, staying in the lesson. */
  const retypeOne = (index: number) =>
    update((l) => {
      const list = l.queue.includes(index) ? l.queue : allOf(l.segments.length);
      return {
        queue: list,
        position: list.indexOf(index),
        results: Object.fromEntries(Object.entries(l.results).filter(([i]) => Number(i) !== index)),
        answers: Object.fromEntries(Object.entries(l.answers).filter(([i]) => Number(i) !== index)),
      };
    });

  const wholeLesson = () => update((l) => ({ queue: allOf(l.segments.length), position: resumePosition(l.results, l.segments.length) }));

  const toSetup = () => {
    update({ mode: 'setup', rawTranscript: '' });
    loadSavedLessons();
  };

  // the sentence being listened to again on the result screen; `take` restarts it on a second press
  const [replay, setReplay] = useState<{ index: number; take: number } | null>(null);
  useEffect(() => {
    if (mode !== 'result') setReplay(null);
  }, [mode]);

  if (!restored) return null; // until the saved lesson is applied, so the setup form does not flash

  if (jumping) {
    return (
      <p role="status" className="flex min-h-64 items-center justify-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Đang mở đúng câu bạn đã ghi chú...
      </p>
    );
  }

  if (mode === 'setup') {
    return (
      <YouTubeSetup
        toolbar={toolbar}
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
        lastOpened={window.localStorage.getItem(lastKey(owner()))}
        savedLessons={savedLessons}
        onSelectSaved={selectSavedLesson}
        onDeleteSaved={deleteSavedLesson}
        runCount={(saved) => Object.keys(loadRun(window.localStorage, owner(), runId(saved.youtubeVideoId, preferredSplit()), splitSegments(toLessonSegments(saved.transcriptData), preferredSplit()).length)).length}
        segmentCount={(saved) => splitSegments(toLessonSegments(saved.transcriptData), preferredSplit()).length}
      />
    );
  }

  const warning = saveError && (
    <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      Chưa lưu được bài học vào tài khoản. Tiến độ vẫn được giữ trên trình duyệt này.
    </p>
  );

  if (mode === 'result') {
    // every sentence with a result, not only this round's: one retyped from the list must not hide the others
    const practised = allOf(segments.length).filter((i) => results[i] !== undefined);
    const done = Object.keys(results).length;
    const nextUp = resumePosition(results, segments.length);
    return (
      <>
        {warning}
        <PracticeSummary
          title={title}
          subtitle={`${done}/${segments.length} câu đã làm`}
          remaining={{
            count: segments.length - done,
            total: segments.length,
            from: nextUp + 1,
            onContinue: () => update({ mode: 'practice', queue: allOf(segments.length), position: nextUp }),
          }}
          typedFor={(s) => answers[Number(s.id)]}
          onReplay={(s) => setReplay((r) => ({ index: Number(s.id), take: (r?.take ?? 0) + 1 }))}
          player={
            replay && segments[replay.index]
              ? {
                  id: String(replay.index),
                  onClose: () => setReplay(null),
                  node: <ReplayClip key={replay.take} videoId={videoId!} start={segments[replay.index].startTime} end={segments[replay.index].endTime} />,
                }
              : undefined
          }
          queue={practised.map((i) => ({ id: String(i), text: segments[i].text }))}
          outcomes={practised.map((i) => ({ segmentId: String(i), score: results[i] }))}
          selfRated={practiceType === 'shadowing'}
          onExit={toSetup}
          onRestartAll={() => retype(allOf(segments.length))}
          onRestartWeak={(weak) => retype(weak.map((s) => Number(s.id)))}
        >
          <NotedWords compact name={title} only={(note) => note.targetType === 'video' && note.targetId === videoId} />
        </PracticeSummary>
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
        split={split}
        queue={queue}
        position={position}
        results={results}
        answers={answers}
        onAnswer={(i, text) => update((l) => ({ answers: { ...l.answers, [i]: text } }))}
        onResult={(i, score) => update((l) => ({ results: { ...l.results, [i]: score } }))}
        onRetry={(i) =>
          update((l) => ({
            results: Object.fromEntries(Object.entries(l.results).filter(([key]) => Number(key) !== i)),
            answers: Object.fromEntries(Object.entries(l.answers).filter(([key]) => Number(key) !== i)),
          }))
        }
        onRetype={retypeOne}
        onRetypeAll={retype}
        onWholeLesson={wholeLesson}
        onMove={(p) => update({ position: Math.min(Math.max(p, 0), queue.length - 1) })}
        onFinish={finish}
        onExit={toSetup}
        onVideoTitle={handleVideoTitle}
      />
    </>
  );
}
