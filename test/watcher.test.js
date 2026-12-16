'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createStore } = require('../src/store');
const { createWatcher } = require('../src/watcher');
const { listContainers } = require('../src/docker');

test('end to end: fake Docker API, fake Discord, alerts survive an outage', async (t) => {
  let status = 'running';
  const api = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/containers/json')) {
      res.end(JSON.stringify([
        { Id: '1', Names: ['/kage'], Labels: {} },
        { Id: '2', Names: ['/lantern-lantern-1'], Labels: { 'com.docker.compose.project': 'lantern' } },
      ]));
    } else {
      res.end(JSON.stringify({ Id: '1', Name: '/kage', RestartCount: 0, State: { Status: status, ExitCode: 1 } }));
    }
  });
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  t.after(() => api.close());

  let online = true;
  const sent = [];
  let edits = 0;
  const channel = {
    async send(payload) { sent.push(payload); return { id: 'board' }; },
    messages: { async edit() { edits++; } },
  };
  const client = { channels: { async fetch() { if (!online) throw new Error('offline'); return channel; } } };
  const config = {
    dockerApi: `http://127.0.0.1:${api.address().port}`, ignore: [], downAfter: 2, restartLimit: 3,
    ownerId: '42', statusChannelId: 's', alertChannelId: 'a',
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-'));
  const make = () => createWatcher({ config, store: createStore(dir), client, listContainers });

  let watcher = make();
  await watcher.tick();
  assert.deepStrictEqual(Object.keys(watcher.state.services), ['kage']);
  assert.strictEqual(sent.length, 1); // the board

  status = 'exited';
  online = false;
  await watcher.tick();
  await watcher.tick();
  assert.strictEqual(watcher.state.pending.length, 1);

  watcher = make(); // restart Lantern while the alert is still queued
  online = true;
  await watcher.tick();
  const alert = sent.find((m) => m.content);
  assert.match(alert.content, /<@42>.*kage/);
  assert.strictEqual(alert.embeds[0].title, 'A house has gone dark');
  assert.strictEqual(alert.files[0].name, 'alert-down.png');
  assert.strictEqual(watcher.state.pending.length, 0);
  assert.ok(edits >= 1);
});
