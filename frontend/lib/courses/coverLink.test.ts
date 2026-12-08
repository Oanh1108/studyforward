import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverFromLink } from './coverLink.ts';

test('keeps a picture link, with spaces made safe', () => {
  assert.equal(coverFromLink(' https://example.com/a b.png '), 'https://example.com/a%20b.png');
});

test('takes the picture of a YouTube video', () => {
  assert.equal(coverFromLink('https://youtu.be/oXI2wBKgzUQ'), 'https://img.youtube.com/vi/oXI2wBKgzUQ/hqdefault.jpg');
  assert.equal(coverFromLink('https://img.youtube.com/vi/oXI2wBKgzUQ/mqdefault.jpg'), 'https://img.youtube.com/vi/oXI2wBKgzUQ/mqdefault.jpg');
});

test('turns a Drive share link into its picture', () => {
  assert.equal(coverFromLink('https://drive.google.com/file/d/1AbC-_9/view?usp=sharing'), 'https://drive.google.com/thumbnail?id=1AbC-_9&sz=w1280');
});

test('refuses anything that is not a https link', () => {
  for (const bad of ['', 'ảnh bìa', 'http://example.com/a.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA']) assert.equal(coverFromLink(bad), null);
});
