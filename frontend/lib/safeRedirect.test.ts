import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeRedirect } from './safeRedirect.ts';

test('paths on this site pass, with their query', () => {
  assert.equal(safeRedirect('/flights?place=train&invite=1'), '/flights?place=train&invite=1');
  assert.equal(safeRedirect('/community'), '/community');
});

test('anything that would leave the site falls back to the dashboard', () => {
  const bad = [null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', '/\n/evil.test', '/.//evil.test', '/..//evil.test', 'javascript:alert(1)'];
  for (const raw of bad) assert.equal(safeRedirect(raw), '/dashboard', JSON.stringify(raw));
});
