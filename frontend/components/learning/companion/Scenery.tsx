/** The sky and grass behind the character, shared by the character screen and the farm. */
import { SCENE } from '@/lib/farm/scene';

export const SCENERY =
  'relative overflow-hidden rounded-3xl border border-emerald-900/10 bg-[linear-gradient(180deg,#def2fb_0%,#eef9f3_36%,#cfeaca_36.5%,#b4dcb5_100%)] p-3 pt-9 dark:border-white/10 dark:bg-[linear-gradient(180deg,#132638_0%,#1b3140_36%,#1f3d2b_36.5%,#163020_100%)] sm:p-4 sm:pt-12';

export function Sky() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 dark:brightness-[0.5] dark:saturate-[0.75]" dangerouslySetInnerHTML={{ __html: SCENE }} />;
}
