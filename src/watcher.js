'use strict';

const { evaluate } = require('./monitor');
const { boardEmbed, alertMessage } = require('./messages');

const MAX_PENDING = 50;
const UNKNOWN_MESSAGE = 10008; // Discord error: the board message was deleted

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
      state.pending.push(...result.events);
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
        await channel.send(alertMessage(state.pending[0], config.ownerId));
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
      const payload = { embeds: [boardEmbed(state, now)] };
      if (state.boardMessageId) {
        try {
          await channel.messages.edit(state.boardMessageId, payload);
          return;
        } catch (error) {
          if (error.code !== UNKNOWN_MESSAGE) throw error;
        }
      }
      const message = await channel.send(payload);
      state.boardMessageId = message.id;
    } catch (error) {
      console.error('Could not update the status board:', error.message);
    }
  }

  // Never run two checks at once; a second caller shares the running one.
  function tick() {
    running ??= check().finally(() => { running = null; });
    return running;
  }

  /** Drops a removed or retired service from the list. */
  async function forget(name) {
    await running;
    if (!Object.hasOwn(state.services, name)) return false;
    delete state.services[name];
    store.save(state);
    return true;
  }

  return { tick, forget, state };
}

module.exports = { createWatcher };
