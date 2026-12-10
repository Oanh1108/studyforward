import { useCallback, useEffect, useMemo, useState } from 'react';
import { userStatsApi } from '@/lib/userStatsApi';

/** Which parts of a word (word, meaning, synonyms, antonyms) the list shows, remembered per user, and which hidden ones were tapped open. */
export interface VocabVisibilityConfig {
  showWord: boolean;
  showMeaning: boolean;
  showSynonyms: boolean;
  showAntonyms: boolean;
}

export const DEFAULT_VISIBILITY: VocabVisibilityConfig = {
  showWord: true,
  showMeaning: true,
  showSynonyms: true,
  showAntonyms: true,
};

export function useVocabVisibility(user: { id?: number | string; email?: string } | null | undefined) {
  const [visibility, setVisibility] = useState<VocabVisibilityConfig>(DEFAULT_VISIBILITY);
  // Individually revealed items: key is `${wordId}_${field}`
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});

  const resetReveals = useCallback(() => setRevealedMap({}), []);

  // LocalStorage storage key for user review visibility preference
  const storageKey = useMemo(() => {
    const userIdentifier = user?.id || (user?.email ? encodeURIComponent(user.email) : 'guest');
    return `sf_vocab_vis_${userIdentifier}`;
  }, [user]);

  // Load saved visibility preferences on mount / user change
  useEffect(() => {
    let isMounted = true;
    if (user) {
      userStatsApi
        .getMyStats()
        .then((stats) => {
          if (isMounted && stats.vocabVisibilityConfig) {
            try {
              const parsed = JSON.parse(stats.vocabVisibilityConfig);
              if (typeof parsed.showWord === 'boolean') {
                setVisibility(parsed);
                return;
              }
            } catch {}
          }
        })
        .catch(() => {});
    }

    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          typeof parsed.showWord === 'boolean' &&
          typeof parsed.showMeaning === 'boolean' &&
          typeof parsed.showSynonyms === 'boolean' &&
          typeof parsed.showAntonyms === 'boolean'
        ) {
          setVisibility(parsed);
        }
      }
    } catch {
      // Ignore parse errors
    }

    return () => {
      isMounted = false;
    };
  }, [storageKey, user]);

  // Save visibility preferences
  const updateVisibility = (partial: Partial<VocabVisibilityConfig>) => {
    setVisibility((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      if (user) {
        userStatsApi.updateProfile({ vocabVisibilityConfig: JSON.stringify(next) }).catch(() => {});
      }
      return next;
    });
    // Reset individual reveals when global visibility settings change
    resetReveals();
  };

  const handleShowAll = () => {
    const allOn: VocabVisibilityConfig = {
      showWord: true,
      showMeaning: true,
      showSynonyms: true,
      showAntonyms: true,
    };
    setVisibility(allOn);
    try {
      localStorage.setItem(storageKey, JSON.stringify(allOn));
    } catch {}
    if (user) {
      userStatsApi.updateProfile({ vocabVisibilityConfig: JSON.stringify(allOn) }).catch(() => {});
    }
    resetReveals();
  };

  // Toggle reveal for a specific word's field
  const toggleReveal = (wordId: number, field: 'word' | 'meaning' | 'synonyms' | 'antonyms') => {
    const key = `${wordId}_${field}`;
    setRevealedMap((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return { visibility, revealedMap, resetReveals, updateVisibility, handleShowAll, toggleReveal };
}
