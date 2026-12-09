import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLIDAYS_2027 } from './holidayThemes2027.ts';
import { contrast, paletteVars } from './palette.ts';

for (const holiday of HOLIDAYS_2027) {
  for (const mode of ['light', 'dark'] as const) {
    test(`${holiday.id} (${mode}): every text colour reads on what it sits on`, () => {
      const v = paletteVars(holiday.palette, mode);
      const pairs: [string, string, string, number][] = [
        ['text on page', '--text-primary', '--bg-base', 7],
        ['text on card', '--text-primary', '--bg-card', 7],
        ['secondary text on page', '--text-secondary', '--bg-base', 4.5],
        ['secondary text on card', '--text-secondary', '--bg-card', 4.5],
        ['muted text on page', '--text-muted', '--bg-base', 4.5],
        ['text on a button', '--on-brand', '--brand', 4.5],
        ['link on page', '--brand-text', '--bg-base', 4.5],
        ['link on card', '--brand-text', '--bg-card', 4.5],
        ['text on a highlight', '--on-accent', '--accent', 4.5],
        ['text on the dark band', '--band-ink', '--band', 4.5],
        ['correction red on page', '--mark-red', '--bg-base', 4.5],
        ['right-answer green on page', '--ok-text', '--bg-base', 4.5],
        ['text on a call to action', '--on-cta', '--cta', 4.5],
      ];
      for (const [what, fg, bg, min] of pairs) {
        const ratio = contrast(v[fg], v[bg]);
        assert.ok(ratio >= min, `${what}: ${fg} ${v[fg]} on ${bg} ${v[bg]} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
      }
    });
  }
}

test('the button colour of a holiday is its palette, not an unrelated colour', () => {
  const tet = HOLIDAYS_2027.find((h) => h.id === 'tet_2027')!;
  // light mode: a darker step of the palette's red, still the same hue family
  const brand = paletteVars(tet.palette, 'light')['--brand'];
  assert.match(brand, /^#[0-9a-f]{6}$/);
  assert.ok(parseInt(brand.slice(1, 3), 16) > parseInt(brand.slice(3, 5), 16), 'red dominates the green channel');
});

test('every holiday defines the colour scales that components use by name', () => {
  for (const holiday of HOLIDAYS_2027) {
    const v = paletteVars(holiday.palette, 'light');
    for (const name of ['blue', 'indigo', 'sky', 'cyan', 'violet', 'purple']) {
      for (const step of ['50', '500', '600', '900']) assert.ok(v[`--color-${name}-${step}`], `${holiday.id} lacks --color-${name}-${step}`);
    }
  }
});
