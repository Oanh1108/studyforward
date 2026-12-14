import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupLink, inviteLink, loginPath } from './invite.ts';

test('the link leads to the place being studied in, else to the room', () => {
  assert.equal(inviteLink('https://x.test', 'train'), 'https://x.test/flights?place=train&invite=1');
  assert.equal(inviteLink('https://x.test'), 'https://x.test/community?invite=1');
});

test('only an invitation survives the trip through login', () => {
  assert.equal(loginPath('/flights', '?place=cafe&invite=1'), '/login?redirect=%2Fflights%3Fplace%3Dcafe%26invite%3D1');
  assert.equal(loginPath('/profile', ''), '/login');
});

test('a group link survives the trip through login', () => {
  const link = new URL(groupLink('https://x.test', 'aB_-9'));
  assert.equal(link.searchParams.get('group'), 'aB_-9');
  assert.match(loginPath(link.pathname, link.search), /^\/login\?redirect=/);
});
