import { test } from 'node:test';
import assert from 'node:assert/strict';
import { talkOnly } from './talkOnly.ts';

const heard = (text: string) => text.split(' ').map((t, i) => ({ text: ` ${t}`, start: i, end: i + 0.5 }));
const said = (text: string) => talkOnly(heard(text)).map((w) => w.text.trim()).join(' ');

test('keeps the talks and drops directions, introductions and questions', () => {
  const recording =
    'Part 4. Directions. Questions 71-73 refer to the following talk and map. Small changes matter. ' +
    'Number 71. Why does the speaker say small changes matter? Number 72. Go on. ' +
    'Questions 74 through 76 refer to the following message. Call me back. Number 74. Who called?';
  assert.equal(said(recording), 'Small changes matter. Call me back.');
});

test('"number" inside a talk does not end it', () => {
  assert.equal(said('refer to the following conversation. What is the job number? Seventeen.'), 'What is the job number? Seventeen.');
});

test('keeps the first sentence when the full stop after "speakers" was not heard', () => {
  assert.equal(said('refer to the following conversation with three speakers Hi Inc. is here.'), 'Hi Inc. is here.');
});

test('leaves a recording without introductions as it is', () => {
  assert.equal(said('Hello there. Number 71.'), 'Hello there. Number 71.');
});
