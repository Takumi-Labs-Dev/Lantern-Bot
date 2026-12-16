'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const { boardMessage, alertMessage } = require('../src/messages');
const { createWatcher } = require('../src/watcher');
const { createStore } = require('../src/store');

const house = (state) => ({ state, detail: state, since: 0 });

test('every alert and board mood has its picture on disk', () => {
  for (const type of ['down', 'looping', 'unhealthy', 'recovered', 'docker-down', 'docker-up']) {
    const message = alertMessage({ type, name: 'kage', detail: 'x', at: 0 }, '42');
    assert.ok(fs.existsSync(message.files[0].attachment), type);
  }
  for (const state of [{ services: { a: house('up') } }, { services: { a: house('down') } }, { services: {}, dockerDown: true }]) {
    assert.ok(fs.existsSync(boardMessage(state).files[0].attachment));
  }
});

test('recoveries do not ping', () => {
  const message = alertMessage({ type: 'recovered', name: 'kage', at: 0 }, '42');
  assert.strictEqual(message.content, '');
  assert.deepStrictEqual(message.allowedMentions.users, []);
});

test('sends without pictures when attaching files is not allowed', async () => {
  const sent = [];
  const channel = {
    async send(payload) {
      if (payload.files) throw Object.assign(new Error('Missing Permissions'), { code: 50013 });
      sent.push(payload);
      return { id: 'board' };
    },
  };
  const watcher = createWatcher({
    config: { ignore: [], downAfter: 2, restartLimit: 3 },
    store: createStore(fs.mkdtempSync(`${os.tmpdir()}/lantern-`)),
    client: { channels: { async fetch() { return channel; } } },
    listContainers: async () => [],
  });
  await watcher.tick();
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(sent[0].embeds[0].image, undefined);
});
