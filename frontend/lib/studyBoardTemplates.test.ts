import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_SHAPES, isTemplateKey, templateStorageKey, type TemplateKey } from './studyBoardTemplates.ts';

test('every template has content with sane numbers and a label', () => {
  for (const [key, shapes] of Object.entries(STARTER_SHAPES) as [TemplateKey, (typeof STARTER_SHAPES)[TemplateKey]][]) {
    assert.ok(shapes.length >= 2, `${key} is not blank`);
    for (const s of shapes) {
      assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y), `${key} position`);
      if (s.kind === 'box') assert.ok(s.w > 0 && s.h > 0 && s.text.length > 0, `${key} box`);
      if (s.kind === 'arrow') assert.ok(s.dx !== 0 || s.dy !== 0, `${key} arrow has length`);
    }
  }
});

test('the four templates the picker offers all exist', () => {
  for (const k of ['mindmap', 'handwriting', 'grammar', 'blank']) assert.ok(isTemplateKey(k));
  assert.equal(isTemplateKey('nope'), false);
  assert.equal(isTemplateKey(undefined), false);
});

test('the storage key is per board', () => {
  assert.notEqual(templateStorageKey('a'), templateStorageKey('b'));
});
