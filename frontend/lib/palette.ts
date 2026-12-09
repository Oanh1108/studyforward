/**
 * Turns a Color Hunt palette (four hex colours) into every colour variable the site uses, for light and dark.
 * A palette is rarely readable as it is, so text colours are moved along the same hue until they clear 4.5:1
 * (WCAG AA) against what they sit on. The site's default look uses the same variables, written out by hand in
 * globals.css.
 */

export interface Palette {
  /** The four colours exactly as Color Hunt lists them. */
  colors: readonly [string, string, string, string];
  /** Which colour (index into `colors`) plays each part. */
  roles: { deep: number; brand: number; accent: number; light: number };
}

type Rgb = readonly [number, number, number];

const toRgb = (hex: string): Rgb => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
};
const toHex = ([r, g, b]: Rgb) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

/** `t` of the way from `a` to `b`. */
export const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as unknown as Rgb);
};

export const luminance = (hex: string): number => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

/** Moves `fg` toward black or white, a little at a time, until it reads on `bg` at `min`. */
function readableOn(fg: string, bg: string, min: number, toward: '#000000' | '#ffffff'): string {
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const c = mix(fg, toward, t);
    if (contrast(c, bg) >= min) return c;
  }
  return toward;
}

/** Whichever of near-black and white reads better on `bg`. */
const inkOn = (bg: string, dark: string): string => (contrast('#ffffff', bg) >= contrast(dark, bg) ? '#ffffff' : dark);

/** A colour of the given lightness (relative luminance), on the way from `c` to black or white. */
function withLuminance(c: string, target: number): string {
  const toward = luminance(c) > target ? '#000000' : '#ffffff';
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const l = luminance(mix(c, toward, mid));
    // moving toward black lowers the luminance, toward white raises it
    const overshoot = toward === '#000000' ? l < target : l > target;
    if (overshoot) hi = mid;
    else lo = mid;
  }
  return mix(c, toward, (lo + hi) / 2);
}

const rgba = (hex: string, a: number) => {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

export type ThemeVars = Record<string, string>;

/** A 50-950 ramp around `base` (the 600 step), the way Tailwind's own colour scales run. */
export function scale(base: string): Record<string, string> {
  return {
    '50': mix(base, '#ffffff', 0.93),
    '100': mix(base, '#ffffff', 0.86),
    '200': mix(base, '#ffffff', 0.72),
    '300': mix(base, '#ffffff', 0.52),
    '400': mix(base, '#ffffff', 0.28),
    '500': mix(base, '#ffffff', 0.12),
    '600': base,
    '700': mix(base, '#000000', 0.16),
    '800': mix(base, '#000000', 0.32),
    '900': mix(base, '#000000', 0.48),
    '950': mix(base, '#000000', 0.64),
  };
}

/** Every variable the site reads, for one palette in light or dark mode. */
export function paletteVars(p: Palette, mode: 'light' | 'dark'): ThemeVars {
  const { colors, roles } = p;
  const [deep, brandSrc, accentSrc, light] = [colors[roles.deep], colors[roles.brand], colors[roles.accent], colors[roles.light]];
  const dark = mode === 'dark';
  // a mid-tone highlight can be too dark for light text and too light for dark text; lighten it until dark text reads
  const darkInk = withLuminance(deep, 0.012);
  const accent = contrast(darkInk, accentSrc) >= 4.5 || contrast('#ffffff', accentSrc) >= 4.5 ? accentSrc : readableOn(accentSrc, darkInk, 4.5, '#ffffff');

  const paper = dark ? withLuminance(deep, 0.012) : mix(light, '#ffffff', 0.7);
  const ink = dark ? mix(light, '#ffffff', 0.7) : withLuminance(deep, 0.012);
  const card = dark ? mix(paper, light, 0.09) : mix(light, '#ffffff', 0.9);
  const toward = dark ? '#ffffff' : '#000000';
  const ink2 = readableOn(mix(ink, paper, 0.3), paper, 5.5, toward);
  const muted = readableOn(mix(ink, paper, 0.5), paper, 4.5, toward);

  const brand = dark ? readableOn(accent, paper, 5.5, '#ffffff') : readableOn(brandSrc, '#ffffff', 5, '#000000');
  const brandHover = dark ? mix(brand, '#ffffff', 0.2) : mix(brand, '#000000', 0.18);
  const brandText = dark ? readableOn(mix(brand, '#ffffff', 0.25), paper, 7, '#ffffff') : readableOn(mix(brand, '#000000', 0.1), paper, 6, '#000000');
  const onBrand = inkOn(brand, paper);
  const markInk = inkOn(accent, darkInk);

  const band = dark ? mix(paper, '#000000', 0.35) : mix(deep, '#000000', 0.5);
  const bandInk = readableOn(mix(light, '#ffffff', 0.35), band, 6, '#ffffff');
  const base = brandSrc;

  // corrections are always a red and right answers a green, whatever the palette
  const red = dark ? readableOn('#ff9c85', paper, 5, '#ffffff') : readableOn('#b3331b', paper, 5, '#000000');
  const ok = dark ? readableOn('#6fdbae', paper, 5, '#ffffff') : readableOn('#0d6a4b', paper, 5, '#000000');

  return {
    '--bg-base': paper,
    '--bg-subtle': dark ? mix(paper, light, 0.06) : mix(light, '#ffffff', 0.55),
    '--bg-muted': dark ? mix(paper, light, 0.12) : mix(light, '#ffffff', 0.4),
    '--bg-card': card,
    '--border': dark ? mix(paper, light, 0.2) : mix(light, ink, 0.16),
    '--border-subtle': dark ? mix(paper, light, 0.13) : mix(light, ink, 0.08),
    '--text-primary': ink,
    '--text-secondary': ink2,
    '--text-muted': muted,
    '--brand': brand,
    '--brand-hover': brandHover,
    '--brand-light': rgba(brand, dark ? 0.2 : 0.16),
    '--brand-text': brandText,
    '--on-brand': onBrand,
    '--accent': accent,
    '--on-accent': markInk,
    '--band': band,
    '--band-ink': bandInk,
    '--wash-a': rgba(dark ? brand : accent, dark ? 0.24 : 0.32),
    '--wash-b': rgba(dark ? deep : mix(accent, light, 0.4), dark ? 0.55 : 0.4),
    '--mark-red': red,
    '--ok-text': ok,
    '--hero-a': dark ? mix(paper, '#000000', 0.2) : mix(deep, '#000000', 0.45),
    '--hero-b': dark ? mix(deep, '#000000', 0.55) : mix(deep, '#000000', 0.1),
    '--hero-c': dark ? mix(brandSrc, '#000000', 0.45) : brandSrc,
    '--cta': accent,
    '--on-cta': markInk,
    // colour scales that components use by name (bg-blue-500, text-indigo-700, ...)
    ...Object.fromEntries(
      (['blue', 'indigo', 'sky', 'cyan'] as const).flatMap((name) =>
        Object.entries(scale(base)).map(([step, c]) => [`--color-${name}-${step}`, c]),
      ),
    ),
    ...Object.fromEntries(
      (['violet', 'purple'] as const).flatMap((name) =>
        Object.entries(scale(readableOn(accent, '#ffffff', 4.5, '#000000'))).map(([step, c]) => [`--color-${name}-${step}`, c]),
      ),
    ),
  };
}

/** The variables as a CSS declaration list. */
export const cssDeclarations = (vars: ThemeVars): string => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
