import assert from 'node:assert/strict';
import { test } from 'node:test';
import { callRoster } from './studyGroupRoster.ts';

const members = [{ userId: 1, name: 'An' }, { userId: 2, name: 'Bình' }, { userId: 3, name: 'Chi' }];

test('a member on the call is listed once, above those who are not', () => {
  const rows = callRoster([{ id: '2', name: 'Bình', mic: false }], members);
  assert.deepEqual(rows.map((r) => [r.name, Boolean(r.live)]), [['Bình', true], ['An', false], ['Chi', false]]);
  assert.equal(rows[0].member, members[1]);
});

test('someone on the call the list does not know yet still shows', () => {
  const [first] = callRoster([{ id: '9', name: '', mic: true }], members);
  assert.equal(first.name, 'Học viên');
  assert.equal(first.member, undefined);
});
