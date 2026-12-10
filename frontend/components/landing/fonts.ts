import { Be_Vietnam_Pro, Bricolage_Grotesque, Caveat } from 'next/font/google';

// Be Vietnam Pro is drawn for Vietnamese diacritics; Bricolage Grotesque gives the headlines their character;
// Caveat is only used for the red-pen corrections on the dictation sheet (English words).
// Each weight and subset is a separate file that is preloaded, so only what the page uses is listed:
// no latin-ext (nothing here needs it) and the fewest weights that keep the hierarchy.
export const bodyFont = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600', '700'],
  variable: '--font-lp-body',
  display: 'swap',
});

export const displayFont = Bricolage_Grotesque({
  subsets: ['latin', 'vietnamese'],
  // one weight: with two, Turbopack cannot fetch the font ("queries have exactly one entry") and a clean build fails
  weight: '800',
  variable: '--font-lp-display',
  display: 'swap',
});

export const penFont = Caveat({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-lp-pen',
  display: 'swap',
});

export const landingFontClasses = `${bodyFont.variable} ${displayFont.variable} ${penFont.variable}`;
