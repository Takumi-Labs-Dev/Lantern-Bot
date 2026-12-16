'use strict';

const { evaluate } = require('./monitor');
const { boardMessage, alertMessage, withoutArt } = require('./messages');

const MAX_PENDING = 50;
const UNKNOWN_MESSAGE = 10008; // Discord error: the board message was deleted
const MISSING_PERMISSIONS = 50013; // Discord error: not allowed in this channel

/** Runs one check cycle: ask Docker, decide, alert, update the board. */
function createWatcher({ config, store, client, listContainers }) {
  const state = store.load();
  let running = null;
  let dockerFailures = 0;

  async function check() {
    const now = Date.now();
    try {
      const containers = await listContainers(config.dockerApi, config.ignore);
      if (state.dockerDown) state.pending.push({ type: 'docker-up', at: now });
      state.dockerDown = false;
      dockerFailures = 0;
      const result = evaluate(state.services, containers, { ...config, now });
      state.services = result.services;
      // Alerts still waiting to be sent are dropped if their container is gone.
      state.pending = state.pending.filter((e) => !e.name || Object.hasOwn(result.services, e.name));
      state.pending.push(...result.events);
      state.checkedAt = now;
    } catch (error) {
      console.error('Docker check failed:', error.message);
      // Same patience as for containers, so a slow boot doesn't ping.
      if (++dockerFailures >= config.downAfter && !state.dockerDown) {
        state.pending.push({ type: 'docker-down', detail: error.message, at: now });
        state.dockerDown = true;
      }
    }
    state.pending = state.pending.slice(-MAX_PENDING);
    store.save(state);

    await sendAlerts();
    await updateBoard(now);
    store.save(state);
  }

  // Alerts stay queued until Discord accepts them (e.g. after an internet drop).
  async function sendAlerts() {
    if (!state.pending.length) return;
    try {
      const channel = await client.channels.fetch(config.alertChannelId);
      while (state.pending.length) {
        const message = alertMessage(state.pending[0], config.ownerId);
        await withArt(message, (payload) => channel.send(payload));
        state.pending.shift();
        store.save(state);
      }
    } catch (error) {
      console.error('Could not send alerts, will retry:', error.message);
    }
  }

  async function updateBoard(now) {
    try {
      const channel = await client.channels.fetch(config.statusChannelId);
      const payload = boardMessage(state, now);
      if (state.boardMessageId) {
        try {
          // `attachments: []` swaps out the old picture instead of stacking them.
          await withArt(payload, (p) => channel.messages.edit(state.boardMessageId, { ...p, attachments: [] }));
          return;
        } catch (error) {
          if (error.code !== UNKNOWN_MESSAGE) throw error;
        }
      }
      const message = await withArt(payload, (p) => channel.send(p));
      state.boardMessageId = message.id;
    } catch (error) {
      console.error('Could not update the status board:', error.message);
    }
  }

  // Without the Attach Files permission, still deliver the message, just plainer.
  async function withArt(payload, deliver) {
    try {
      return await deliver(payload);
    } catch (error) {
      if (error.code !== MISSING_PERMISSIONS) throw error;
      const plain = await deliver(withoutArt(payload));
      console.warn('No pictures: give Lantern the Attach Files permission in that channel.');
      return plain;
    }
  }

  // Never run two checks at once; a second caller shares the running one.
  function tick() {
    running ??= check().finally(() => { running = null; });
    return running;
  }

  return { tick, state };
}

module.exports = { createWatcher };
