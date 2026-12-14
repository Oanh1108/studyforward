import { useCallback, useEffect, useRef, useState } from 'react';
import type { CompanionState } from '../companionApi.ts';
import { farmApi, type FarmState, type FarmView } from '../farmApi.ts';

/**
 * The garden and every farm action. Each answer also carries the companion, handed to `onCompanion` so stars, bag and
 * fullness stay in step with the rest of the panel. An action returns true when it worked.
 */
export function useFarm(onCompanion: (next: CompanionState) => void, onError: (message: string) => void) {
  const [farm, setFarm] = useState<FarmView | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const handlers = useRef({ onCompanion, onError });
  useEffect(() => {
    handlers.current = { onCompanion, onError };
  });

  const apply = useCallback((next: FarmState) => {
    setFarm(next.farm);
    handlers.current.onCompanion(next.companion);
  }, []);

  /** Reads the garden again; crops grow from sittings finished elsewhere, so coming back to the tab reloads too. */
  const load = useCallback(() => {
    farmApi.get().then(
      (next) => {
        setFailed(false);
        apply(next);
      },
      () => setFailed(true),
    );
  }, [apply]);

  useEffect(() => {
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);

  const act = useCallback(
    async (call: () => Promise<FarmState>): Promise<boolean> => {
      setBusy(true);
      try {
        apply(await call());
        return true;
      } catch (e) {
        handlers.current.onError(e instanceof Error ? e.message : 'Có lỗi xảy ra.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [apply],
  );

  return {
    farm,
    failed,
    busy,
    reload: load,
    buySeed: (cropId: string, qty?: number) => act(() => farmApi.buySeed(cropId, qty)),
    unlock: (slot: number) => act(() => farmApi.unlock(slot)),
    plant: (slot: number, cropId: string) => act(() => farmApi.plant(slot, cropId)),
    harvest: (slot: number) => act(() => farmApi.harvest(slot)),
    sell: (cropId: string, qty?: number) => act(() => farmApi.sell(cropId, qty)),
    eat: (cropId: string) => act(() => farmApi.eat(cropId)),
    testGrow: (slot: number) => act(() => farmApi.testGrow(slot)),
  };
}
