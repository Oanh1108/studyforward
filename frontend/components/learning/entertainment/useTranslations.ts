import { useCallback, useEffect, useState } from 'react';
import { myVocabApi } from '@/lib/myVocabApi';
import { errorMessage } from '@/lib/errors';
import type { TranscriptSegment } from '@/lib/youtubeUtils';

/** The most lines the server takes in one request. */
const BLOCK = 60;
const key = (videoId: string) => `sf-video-vi-v1:${videoId}`;

export interface Translations {
  /** The Vietnamese of each line: undefined while on its way, null when it could not be had. */
  of: (index: number) => string | null | undefined;
  error: string | null;
  retry: () => void;
}

function kept(videoId: string): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(key(videoId)) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/** Vietnamese subtitles for a whole video, asked for block by block and remembered in this browser. */
export function useTranslations(videoId: string, lines: TranscriptSegment[]): Translations {
  // by the English line, so a different cut of the captions cannot put a meaning on the wrong line
  const [known, setKnown] = useState<Record<string, string>>(() => kept(videoId));
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    (async () => {
      const all = kept(videoId);
      for (let from = 0; from < lines.length && !gone; from += BLOCK) {
        const block = lines.slice(from, from + BLOCK).map((l) => l.text);
        if (block.every((text) => all[text])) continue;
        const { translations } = await myVocabApi.translateLines(block);
        block.forEach((text, i) => {
          all[text] = translations[i];
        });
        try {
          window.localStorage.setItem(key(videoId), JSON.stringify(all));
        } catch {
          /* storage full or blocked: asked again next time */
        }
        if (!gone) setKnown({ ...all });
      }
    })().catch((e) => {
      if (!gone) setError(errorMessage(e, 'Chưa dịch được phụ đề.'));
    });
    return () => {
      gone = true;
    };
  }, [videoId, lines, attempt]);

  const of = useCallback((index: number) => known[lines[index]?.text] ?? (error ? null : undefined), [known, lines, error]);
  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);
  return { of, error, retry };
}
