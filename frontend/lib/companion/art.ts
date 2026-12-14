import { CHARACTER_ART, CLOTHING_ART, ICON_ART, PET_ART } from './artData.ts';
import type { Mood, Outfit } from '../companionApi.ts';

const MOODS: Mood[] = ['happy', 'ok', 'hungry'];

/** Shows only the face that matches the mood: the drawn art carries all three faces. */
function pickFace(markup: string, mood: Mood): string {
  let out = markup;
  for (const m of MOODS) {
    out = out.replace(new RegExp(`<g id="face-${m}"(?: display="none")?>`), m === mood ? '<g>' : '<g display="none">');
  }
  return out;
}

const wrap = (viewBox: string, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`;

/** The character with its clothes layered on (top, then hat, then accessory) and the face for its mood. */
export function characterSvg(preset: string, outfit: Outfit, mood: Mood): string {
  const base = CHARACTER_ART[preset] ?? CHARACTER_ART.boy1 ?? '';
  const layer = (id?: string) => (id ? CLOTHING_ART[id] ?? '' : '');
  return wrap('0 0 240 360', pickFace(base, mood) + layer(outfit.top) + layer(outfit.hat) + layer(outfit.accessory));
}

export function petSvg(kind: string, mood: Mood): string {
  return wrap('0 0 200 200', pickFace(PET_ART[kind] ?? '', mood));
}

/** Marks each open eye so it can blink: the iris and the three dots drawn on it. Closed, smiling eyes are left alone. */
export function withBlink(markup: string): string {
  return markup.replace(/<circle [^>]*fill="url\(#\w+-eye\)"\/>(?:<circle [^>]*\/>){3}/g, '<g class="cmp-blink">$&</g>');
}

/** A clothing item drawn alone, as it sits on the character (for shop and wardrobe tiles). */
export function clothingSvg(id: string): string {
  // cropped to where the item sits so it fills a small tile
  const box = id.startsWith('hat_') ? '50 0 140 110' : id.startsWith('top_') ? '30 150 180 120' : id === 'acc_scarf' ? '60 140 120 110' : id === 'acc_headphones' ? '50 10 140 140' : '55 40 130 100';
  return wrap(box, CLOTHING_ART[id] ?? '');
}

/** Food and star icons are complete SVG documents already. */
export function iconSvg(id: string): string {
  return ICON_ART[id] ?? '';
}
