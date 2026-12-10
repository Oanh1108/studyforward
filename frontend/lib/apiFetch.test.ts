import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isApiUrl, prepareApiRequest } from './apiFetch.ts';
import { COOKIE_SESSION_TOKEN, readAccessToken } from './authToken.ts';

const store = (data: Record<string, string>) => ({ getItem: (k: string) => data[k] ?? null });

test('cookie mode: signed in means a saved profile, and the answer is never a real token', () => {
  assert.equal(readAccessToken({ local: store({ user: '{}' }), session: store({}) }, true), COOKIE_SESSION_TOKEN);
  assert.equal(readAccessToken({ local: store({}), session: store({ user: '{}' }) }, true), COOKIE_SESSION_TOKEN);
  assert.equal(readAccessToken({ local: store({}), session: store({}) }, true), null);
  // a token left over from before is not used
  assert.equal(readAccessToken({ local: store({ accessToken: 'old' }), session: store({}) }, true), null);
});

test('classic mode reads the stored token', () => {
  assert.equal(readAccessToken({ local: store({ accessToken: 'a' }), session: store({}) }, false), 'a');
  assert.equal(readAccessToken({ local: store({}), session: store({ accessToken: 'b' }) }, false), 'b');
  assert.equal(readAccessToken({ local: store({ user: '{}' }), session: store({}) }, false), null);
});

test('API addresses are told apart from other requests', () => {
  assert.equal(isApiUrl('https://api.example.com/api/auth/me', 'https://api.example.com'), true);
  assert.equal(isApiUrl('https://other.example.com/api/x', 'https://api.example.com'), false);
  assert.equal(isApiUrl('/api/auth/me', ''), true);
  assert.equal(isApiUrl('/dashboard', ''), false);
});

test('a request to the API carries the cookie, and a placeholder token is removed', () => {
  const out = prepareApiRequest({ method: 'POST', headers: { Authorization: `Bearer ${COOKIE_SESSION_TOKEN}`, 'Content-Type': 'application/json' } });
  assert.equal(out.credentials, 'include');
  const headers = out.headers as Headers;
  assert.equal(headers.get('authorization'), null);
  assert.equal(headers.get('content-type'), 'application/json');
});

test('"Bearer null" is dropped too, but a real token and an explicit credentials choice are kept', () => {
  assert.equal((prepareApiRequest({ headers: { Authorization: 'Bearer null' } }).headers as Headers).get('authorization'), null);
  assert.equal((prepareApiRequest({ headers: { Authorization: 'Bearer abc.def' } }).headers as Headers).get('authorization'), 'Bearer abc.def');
  assert.equal(prepareApiRequest({ credentials: 'omit' }).credentials, 'omit');
  assert.equal(prepareApiRequest(undefined).credentials, 'include');
});
