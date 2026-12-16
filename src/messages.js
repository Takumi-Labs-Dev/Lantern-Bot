'use strict';

const { BAD } = require('./monitor');

const ICONS = { up: '🟢', starting: '🟡', down: '🔴', looping: '🔁', unhealthy: '🟠' };
const AMBER = 0xf2b35b;
const RED = 0xd9534f;
const GREEN = 0x7fb069;

const ago = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;

/** The embed for the live status board and /status. */
function boardEmbed({ services, dockerDown }, now = Date.now()) {
  const entries = Object.entries(services).sort(([a], [b]) => a.localeCompare(b));
  const problems = entries.filter(([, s]) => BAD.has(s.state)).length;

  const lines = entries.map(
    ([name, s]) => `${ICONS[s.state]} **${name}** · ${s.detail} · since ${ago(s.since)}`,
  );
  let body = lines.join('\n') || 'No houses to watch yet.';
  if (body.length > 3500) body = `${body.slice(0, body.lastIndexOf('\n', 3500))}\n…and more`;

  let headline = 'All windows are lit. Rest easy.';
  if (problems) headline = `${problems} ${problems === 1 ? 'house has' : 'houses have'} gone dark.`;
  if (dockerDown) headline = 'The fog is thick: I cannot reach Docker. The list below may be stale.';

  return {
    title: '🏮 Lantern watch',
    description: `${headline}\n\n${body}`,
    color: dockerDown ? AMBER : problems ? RED : GREEN,
    footer: { text: 'Takumi Labs · last checked' },
    timestamp: new Date(now).toISOString(),
  };
}

const ALERTS = {
  down: (e) => `🔴 **${e.name}** has gone dark: ${e.detail}.`,
  looping: (e) => `🔁 **${e.name}** keeps restarting.`,
  unhealthy: (e) => `🟠 **${e.name}** is running but its health check is failing.`,
  recovered: (e) => `🟢 **${e.name}** is lit again.`,
  'docker-down': (e) => `🌫️ I cannot reach Docker: ${e.detail}.`,
  'docker-up': () => '🏮 I can see Docker again.',
};
const QUIET = new Set(['recovered', 'docker-up']);

/** One alert message. Problems ping the owner; recoveries stay quiet. */
function alertMessage(event, ownerId) {
  const ping = QUIET.has(event.type) ? '' : `<@${ownerId}> `;
  return {
    content: `${ping}${ALERTS[event.type](event)} (${ago(event.at)})`,
    allowedMentions: { parse: [], users: ping ? [ownerId] : [] },
  };
}

module.exports = { boardEmbed, alertMessage };
