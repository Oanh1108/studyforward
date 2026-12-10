import type { FARM_CROPS, FarmState, calculatePlotProgress } from '@/lib/farmSystem';

export type FarmTab = 'farm' | 'shop' | 'barn' | 'earn';

/** A plot together with how far its crop has grown and the crop itself. */
export type PlotWithProgress = FarmState['plots'][number] & {
  progress: ReturnType<typeof calculatePlotProgress>;
  crop: (typeof FARM_CROPS)[number] | null | undefined;
};
