"use client";

import { useEffect, useState } from 'react';
import { inviteLink } from '@/lib/focus/invite';

/** Shares the invitation: the phone's share sheet on touch screens, the clipboard elsewhere. */
export function useInvite(mode?: string) {
  const [copied, setCopied] = useState(false);
  // shown to copy by hand when the browser gives no clipboard (a plain http address, for one)
  const [manual, setManual] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const invite = async () => {
    const url = inviteLink(window.location.origin, mode);
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: 'Vào học cùng mình trên StudyForward', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setManual(null);
      setCopied(true);
    } catch (err) {
      // closing the share sheet is not a failure
      if (!(err instanceof DOMException && err.name === 'AbortError')) setManual(url);
    }
  };

  return { copied, manual, invite };
}
