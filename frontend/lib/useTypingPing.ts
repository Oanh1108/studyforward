import { useCallback, useRef } from 'react';

/** Tells the server "I am typing" at most once every few seconds, however fast the keys come. */
export function useTypingPing(send: () => Promise<unknown>, everyMs = 2500) {
  const last = useRef(0);
  const latest = useRef(send);
  latest.current = send;
  return useCallback(() => {
    const now = Date.now();
    if (now - last.current < everyMs) return;
    last.current = now;
    void latest.current().catch(() => undefined);
  }, [everyMs]);
}
