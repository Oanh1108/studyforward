import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileKind, gridPositions, paginate } from './boardPages.ts';

test('tells documents and pictures apart', () => {
  assert.equal(fileKind({ name: 'Đề.PDF', type: '' }), 'pdf');
  assert.equal(fileKind({ name: 'bai.docx', type: '' }), 'docx');
  assert.equal(fileKind({ name: 'cu.doc', type: 'application/msword' }), 'doc');
  assert.equal(fileKind({ name: 'a.png', type: 'image/png' }), 'image');
  assert.equal(fileKind({ name: 'a.svg', type: 'image/svg+xml' }), 'other');
  assert.equal(fileKind({ name: 'a.mp4', type: 'video/mp4' }), 'other');
});

test('fills pages in order and keeps a too-tall block whole', () => {
  const blocks = [
    { top: 0, bottom: 400 },
    { top: 410, bottom: 900 },
    { top: 910, bottom: 1300 },
    { top: 1310, bottom: 3000 },
    { top: 3010, bottom: 3050 },
  ];
  assert.deepEqual(paginate(blocks, 1000), [[0, 1], [2], [3], [4]]);
  assert.deepEqual(paginate([], 1000), []);
});

test('lays pages out in rows', () => {
  const size = { w: 100, h: 50 };
  assert.deepEqual(gridPositions([size, { w: 100, h: 80 }, size], 2, 10), [
    { x: 0, y: 0 },
    { x: 110, y: 0 },
    { x: 0, y: 90 },
  ]);
});
