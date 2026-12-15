import { useCallback, useEffect, useRef, useState } from 'react';
import { myVocabApi, type VideoWord } from '@/lib/myVocabApi';
import { errorMessage } from '@/lib/errors';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { mergeWords, transcriptBlocks } from '@/lib/entertainment/watch';

export interface VideoWords {
  words: VideoWord[] | null;
  error: string | null;
  reload: () => void;
}

// v3: lists made before long videos were read to the end, or with the channel's "subscribe" words, are asked again
const key = (videoId: string) => `sf-video-words-v3:${videoId}`;

function kept(videoId: string): VideoWord[] | null {
  try {
    const list = JSON.parse(window.localStorage.getItem(key(videoId)) || 'null') as VideoWord[] | null;
    return list?.length ? list : null;
  } catch {
    return null;
  }
}

/** The graded words of one video, asked for when first needed and then remembered in this browser. */
export function useVideoWords(videoId: string, lines: TranscriptSegment[], wanted: boolean): VideoWords {
  const [words, setWords] = useState<VideoWord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    const before = kept(videoId);
    if (before) return setWords(before);
    // a long video is read in several pieces
    Promise.allSettled(transcriptBlocks(lines.map((l) => l.text)).map((block) => myVocabApi.videoWords(block))).then((answers) => {
      const lists = answers.flatMap((a) => (a.status === 'fulfilled' ? [a.value.words] : []));
      if (!lists.length) {
        const failed = answers.find((a) => a.status === 'rejected');
        return setError(errorMessage(failed?.reason, 'Chưa soạn được từ vựng.'));
      }
      const all = mergeWords(lists);
      setWords(all);
      // a list with a piece missing is shown but not remembered, so the next visit asks for that piece again
      if (lists.length < answers.length) return;
      try {
        window.localStorage.setItem(key(videoId), JSON.stringify(all));
      } catch {
        /* storage full or blocked: asked again next time */
      }
    });
  }, [videoId, lines]);

  const asked = useRef(false);
  useEffect(() => {
    if (!wanted || asked.current) return;
    asked.current = true;
    load();
  }, [wanted, load]);

  return { words, error, reload: load };
}
