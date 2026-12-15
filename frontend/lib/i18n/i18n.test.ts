import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fill, translate } from './index.ts';
import { messages } from './messages/index.ts';

const LANGS = ['ko', 'ja', 'zh', 'th'] as const;

test('a sentence is translated for the other courses and stays Vietnamese for English', () => {
  assert.equal(translate('ko', 'Trang chủ'), '홈');
  assert.equal(translate('en', 'Trang chủ'), 'Trang chủ');
  assert.equal(translate('ko', 'Câu chưa có bản dịch'), 'Câu chưa có bản dịch');
});

test('placeholders are filled', () => {
  assert.equal(fill('Còn {n} ngày', { n: 3 }), 'Còn 3 ngày');
  assert.equal(fill('Còn {n} ngày'), 'Còn {n} ngày');
});

test('every translation is there and keeps the placeholders of its sentence', () => {
  for (const [vietnamese, entry] of Object.entries(messages)) {
    const names = [...vietnamese.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const lang of LANGS) {
      assert.ok(entry[lang]?.trim(), `${lang}: ${vietnamese}`);
      assert.equal([...entry[lang].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(), names, `${lang} placeholders: ${vietnamese}`);
    }
  }
});

// Every sentence given to t() in the source has to be in the messages, or the screen would quietly stay Vietnamese.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.(test|spec)\./.test(name) ? [path] : [];
  });
}

test('every t() sentence in the source has a translation', () => {
  const missing: string[] = [];
  for (const file of [...sources('components'), ...sources('app'), ...sources('lib')]) {
    const code = readFileSync(file, 'utf8');
    for (const m of code.matchAll(/\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) {
      const text = (m[1] ?? m[2]).replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text) && !messages[text]) missing.push(`${file}: ${text}`);
    }
  }
  assert.deepEqual(missing, []);
});
