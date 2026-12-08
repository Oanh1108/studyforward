/** The practice left open in a browser tab (where you are, what you typed) belongs to whoever was signed in. */

import { currentOwner } from './owner.ts';

interface TabStorage {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const OWNER_KEY = 'dictation:owner';

export function forgetTabPractice(tab: TabStorage): void {
  const keys = Array.from({ length: tab.length }, (_, i) => tab.key(i)).filter((k): k is string => !!k?.startsWith('dictation:'));
  for (const key of keys) tab.removeItem(key);
}

/** Drops what another account left in this tab, and marks the tab as the current account's. */
export function claimTabPractice(local: { getItem(key: string): string | null }, tab: TabStorage): void {
  try {
    const owner = currentOwner(local, tab);
    const before = tab.getItem(OWNER_KEY);
    if (before !== null && before !== owner) forgetTabPractice(tab);
    tab.setItem(OWNER_KEY, owner);
  } catch {
    // storage blocked: nothing is kept in the tab either
  }
}
