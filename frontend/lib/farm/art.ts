import { BED_EMPTY, BED_GROWING, BED_LOCKED, BED_RIPE, BED_SPROUT } from './scene.ts';

// Drawn for the study farm; our own static markup, so it is safe to inject.
const wrap = (viewBox: string, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%">${inner}</svg>`;

const CROP: Record<string, string> = {
  carrot: "<path d=\"M27 14c2-5 6-7 10-7-1 4-3 7-7 9\" fill=\"#3f9b65\" stroke=\"#226640\" stroke-width=\"1.8\" stroke-linejoin=\"round\" /><path d=\"M24 13c0-5 2-8 5-10 1 4 0 8-2 11\" fill=\"#52b578\" stroke=\"#226640\" stroke-width=\"1.8\" stroke-linejoin=\"round\" /><path d=\"M17 17c4-4 10-4 14 0 3 3 3 8-1 13l-11 11c-2.5 2.5-6 2.5-7.5 1s-1.5-5 1-7.5L17 17z\" fill=\"#ea7b2f\" stroke=\"#a64b12\" stroke-width=\"2\" stroke-linejoin=\"round\" /><path d=\"M20 22l4 3M16 28l3.5 2.5M13 33l3 2\" stroke=\"#c25917\" stroke-width=\"1.8\" stroke-linecap=\"round\" />",
  strawberry: "<path d=\"M14 15c3-4 17-4 20 0 5 5 2 18-6 24-2.5 2-5.5 2-8 0-8-6-11-19-6-24z\" fill=\"#e14b56\" stroke=\"#9e2431\" stroke-width=\"2\" /><path d=\"M24 13c-3-4-7-4-10-2 2 3 5 4 8 4m2-2c3-4 7-4 10-2-2 3-5 4-8 4\" fill=\"#3f9b65\" stroke=\"#226640\" stroke-width=\"1.8\" stroke-linejoin=\"round\" /><path d=\"M24 12V7\" stroke=\"#226640\" stroke-width=\"2.2\" stroke-linecap=\"round\" /><circle cx=\"19\" cy=\"22\" r=\"1.4\" fill=\"#fde68a\" /><circle cx=\"25\" cy=\"21\" r=\"1.4\" fill=\"#fde68a\" /><circle cx=\"30\" cy=\"24\" r=\"1.4\" fill=\"#fde68a\" /><circle cx=\"21\" cy=\"29\" r=\"1.4\" fill=\"#fde68a\" /><circle cx=\"27\" cy=\"31\" r=\"1.4\" fill=\"#fde68a\" /><circle cx=\"24\" cy=\"36\" r=\"1.3\" fill=\"#fde68a\" />",
  sunflower: "<path d=\"M24 27v16\" stroke=\"#2f7d4f\" stroke-width=\"3\" stroke-linecap=\"round\" /><path d=\"M24 37c-5-1-8-4-9-8 4 0 7 2 9 5\" fill=\"#46a56b\" stroke=\"#226640\" stroke-width=\"1.6\" stroke-linejoin=\"round\" /><g fill=\"#f5b81d\" stroke=\"#b8750b\" stroke-width=\"1.4\"><ellipse cx=\"24\" cy=\"9\" rx=\"3.4\" ry=\"6\" /><ellipse cx=\"24\" cy=\"29\" rx=\"3.4\" ry=\"6\" /><ellipse cx=\"14\" cy=\"19\" rx=\"6\" ry=\"3.4\" /><ellipse cx=\"34\" cy=\"19\" rx=\"6\" ry=\"3.4\" /><ellipse cx=\"17\" cy=\"12\" rx=\"3.4\" ry=\"5.5\" transform=\"rotate(-45 17 12)\" /><ellipse cx=\"31\" cy=\"26\" rx=\"3.4\" ry=\"5.5\" transform=\"rotate(-45 31 26)\" /><ellipse cx=\"31\" cy=\"12\" rx=\"3.4\" ry=\"5.5\" transform=\"rotate(45 31 12)\" /><ellipse cx=\"17\" cy=\"26\" rx=\"3.4\" ry=\"5.5\" transform=\"rotate(45 17 26)\" /></g><circle cx=\"24\" cy=\"19\" r=\"7\" fill=\"#7c4a21\" stroke=\"#4f2c11\" stroke-width=\"1.8\" /><circle cx=\"22\" cy=\"17.5\" r=\"1\" fill=\"#c28e5c\" /><circle cx=\"26\" cy=\"18\" r=\"1\" fill=\"#c28e5c\" /><circle cx=\"24\" cy=\"21.5\" r=\"1\" fill=\"#c28e5c\" />",
};

export const cropSvg = (cropId: string) => wrap('0 0 48 48', CROP[cropId] ?? '');

export type BedStage = 'empty' | 'locked' | 'sprout' | 'growing' | 'ripe';

/** The picture of one bed. A crop without its own drawing borrows the carrot's. */
export function bedSvg(stage: BedStage, cropId = 'carrot'): string {
  if (stage === 'empty') return BED_EMPTY;
  if (stage === 'locked') return BED_LOCKED;
  const art = stage === 'sprout' ? BED_SPROUT : stage === 'growing' ? BED_GROWING : BED_RIPE;
  return art[cropId] ?? art.carrot;
}

/** Gives a drawing its own gradient ids, so two copies on one page never share them. */
export function ownIds(markup: string, suffix: string): string {
  return markup.replace(/\bid="([^"]+)"/g, `id="$1-${suffix}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${suffix})`);
}
