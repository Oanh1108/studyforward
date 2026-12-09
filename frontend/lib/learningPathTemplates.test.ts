import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_TEMPLATES, TEMPLATE_SCENARIOS } from './learningPathTemplates.ts';
import { SCENARIOS } from './communication/conversation.ts';
import { bookLessonLevel } from './learningPathItem.ts';

const find = (id: string) => COURSE_TEMPLATES.find((t) => t.id === id)!;
const lessonSteps = (id: string) => find(id).sections.flatMap((s) => s.items).filter((i) => i.type === 'lesson');

test('the A2 path has one lesson step for each of the 25 lessons, in order, in 3 levels', () => {
  const ids = lessonSteps('giao-tiep-a2').map((i) => i.referenceId);
  assert.deepEqual(ids, Array.from({ length: 25 }, (_, i) => `gt-a2-${String(i + 1).padStart(2, '0')}`));
  assert.equal(find('giao-tiep-a2').sections.length, 3);
});

test('the B2+ path has one lesson step for each of the 28 lessons, in order, in 4 chapters', () => {
  const ids = lessonSteps('giao-tiep-b2plus').map((i) => i.referenceId);
  assert.deepEqual(ids, Array.from({ length: 28 }, (_, i) => `gt-b2-${String(i + 1).padStart(2, '0')}`));
  assert.equal(find('giao-tiep-b2plus').sections.length, 4);
});

test('every lesson id points at a level the Courses page can open', () => {
  for (const t of COURSE_TEMPLATES) for (const s of lessonSteps(t.id)) assert.ok(bookLessonLevel(s.referenceId!), s.referenceId);
});

test('each lesson step is in the book order the path names (Buổi 1, Phụ đạo 1, … / Day 1, …)', () => {
  const numbered = (id: string) =>
    lessonSteps(id).map((s) => s.title.match(/^(?:Buổi|Day) (\d+)/)?.[1]).filter(Boolean).map(Number);
  for (const id of ['giao-tiep-a2', 'giao-tiep-b2plus']) {
    const nums = numbered(id);
    assert.deepEqual(nums, [...nums].sort((a, b) => a - b), id);
  }
  assert.equal(numbered('giao-tiep-a2').length, 19);
  assert.equal(numbered('giao-tiep-b2plus').length, 24);
});

test('conversation steps only name conversations the app really has', () => {
  assert.ok(TEMPLATE_SCENARIOS.every((id) => SCENARIOS.some((s) => s.id === id)));
  const real = new Set(SCENARIOS.map((s) => s.title));
  const names = COURSE_TEMPLATES.flatMap((t) =>
    t.sections.flatMap((s) => s.items.filter((i) => i.type === 'communication').map((i) => i.title.split(': ')[1])),
  );
  assert.ok(names.length > 0);
  for (const n of names) assert.ok(real.has(n), n);
});

test('titles fit what the server accepts', () => {
  for (const t of COURSE_TEMPLATES) {
    assert.ok(t.title.length <= 150 && t.description.length <= 1000);
    for (const s of t.sections) for (const i of s.items) assert.ok(i.title.length <= 200, i.title);
  }
});
