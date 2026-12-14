"use client";

import { useSyncExternalStore } from 'react';
import { messagingApi } from './messagingApi';

const REFRESH_MS = 30000;
let count = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();

const set = (n: number) => {
  if (n === count) return;
  count = n;
  listeners.forEach((l) => l());
};

const load = () => {
  if (document.hidden) return;
  // signed out or unreachable: keep what was shown
  messagingApi.counts().then((c) => set(c.unread + c.requests), () => {});
};

// one poll for every badge on the page
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    load();
    timer = window.setInterval(load, REFRESH_MS);
    window.addEventListener('messages:read', load);
    document.addEventListener('visibilitychange', load);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.clearInterval(timer);
      window.removeEventListener('messages:read', load);
      document.removeEventListener('visibilitychange', load);
    }
  };
}

/** Unread messages plus friend requests waiting for an answer, for the badge in the menu. */
export const useUnreadMessages = () => useSyncExternalStore(subscribe, () => count, () => 0);
