import test from 'node:test';
import assert from 'node:assert/strict';
const values = new Map();
globalThis.window = { location: { search: '', pathname: '/login' } };
globalThis.sessionStorage = { setItem: (k, v) => values.set(k, v), getItem: k => values.get(k), removeItem: k => values.delete(k) };
const { safeNext, getNext, rememberNext, forgetNext } = await import('../src/login/params.js');
test('only known internal workspace routes are accepted', () => {
  for (const value of ['https://evil.test', '//evil.test', '../karna', 'login', 'signup', 'not-a-page']) assert.equal(safeNext(value), 'karna');
  assert.equal(safeNext('/karna'), 'karna');
  assert.equal(safeNext('/admin'), 'admin');
  assert.equal(safeNext('/passport'), 'passport');
  assert.equal(safeNext('academics.html'), 'academics');
});
test('OAuth return restores destination once', () => {
  rememberNext('karna');
  assert.equal(getNext(), 'karna');
  forgetNext();
  assert.equal(getNext(), 'karna');
});
