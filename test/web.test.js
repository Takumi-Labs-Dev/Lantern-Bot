'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startWeb } = require('../src/web');

const watcher = {
  state: { dockerDown: false, checkedAt: 1, services: { kage: { id: 'secret-id', state: 'up', detail: 'running', since: 1 } } },
};

async function serve(t, password) {
  const server = startWeb({ password, watcher, port: 0 });
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (value, type = 'application/json') =>
    fetch(`${base}/login`, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify({ password: value }) });
  return { base, login };
}

test('data needs a login, and ids are never sent', async (t) => {
  const { base, login } = await serve(t, 'sea');
  assert.strictEqual((await fetch(`${base}/api/status`)).status, 401);

  const res = await login('sea');
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly; SameSite=Strict/);
  const headers = { cookie: setCookie.split(';')[0] };

  const body = await (await fetch(`${base}/api/status`, { headers })).text();
  assert.match(body, /kage/);
  assert.doesNotMatch(body, /secret-id/);

  await fetch(`${base}/logout`, { method: 'POST', headers });
  assert.strictEqual((await fetch(`${base}/api/status`, { headers })).status, 401);
});

test('five wrong guesses lock the door, even for the right password', async (t) => {
  const { login } = await serve(t, 'sea');
  for (let i = 0; i < 5; i++) assert.strictEqual((await login('nope')).status, 401);
  assert.strictEqual((await login('sea')).status, 429);
});

test('no password means no dashboard', async (t) => {
  const { login } = await serve(t, null);
  assert.strictEqual((await login('')).status, 503);
});

test('form posts and path tricks are refused', async (t) => {
  const { base, login } = await serve(t, 'sea');
  assert.strictEqual((await login('sea', 'text/plain')).status, 415);
  assert.strictEqual((await fetch(`${base}/assets/..%2F.env`)).status, 404);
  assert.strictEqual((await fetch(`${base}/village.html`)).status, 404);
  assert.strictEqual((await fetch(`${base}/assets/house-lit.png`)).status, 200);
});
