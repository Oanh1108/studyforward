import { useCallback, useEffect, useRef, useState } from 'react';
import { companionApi, type CompanionState } from '../companionApi.ts';

/**
 * The learner's companion state plus every action. Each action returns true when it worked; when it fails the reason
 * (already in Vietnamese from the server) is in `error` and the old state stays on screen.
 */
export function useCompanion() {
  const [state, setState] = useState<CompanionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await companionApi.get();
      if (alive.current) setState(next);
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  // first load: loading already starts true, so nothing is set synchronously here
  useEffect(() => {
    companionApi.get().then(
      (next) => {
        if (alive.current) setState(next);
      },
      (e) => {
        if (alive.current) setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.');
      },
    ).finally(() => {
      if (alive.current) setLoading(false);
    });
  }, []);

  const act = useCallback(async (call: () => Promise<CompanionState>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      const next = await call();
      if (alive.current) setState(next);
      return true;
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Có lỗi xảy ra.');
      return false;
    } finally {
      if (alive.current) setBusy(false);
    }
  }, []);

  return {
    state,
    loading,
    error,
    busy,
    reload: load,
    /** Takes a companion state that came back from elsewhere (the farm). */
    replace: setState,
    clearError: () => setError(null),
    create: (preset: string, name: string) => act(() => companionApi.create(preset, name)),
    rename: (target: 'character' | 'pet', name: string) => act(() => companionApi.rename(target, name)),
    buy: (itemId: string, qty?: number) => act(() => companionApi.buy(itemId, qty)),
    adoptPet: (kind: string, name: string) => act(() => companionApi.adoptPet(kind, name)),
    equip: (slot: 'hat' | 'top' | 'accessory', itemId: string | null) => act(() => companionApi.equip(slot, itemId)),
    feed: (target: 'character' | 'pet', foodId: string) => act(() => companionApi.feed(target, foodId)),
  };
}
