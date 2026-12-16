'use strict';

const path = require('node:path');
const { BAD } = require('./monitor');

const ASSETS = path.join(__dirname, '..', 'assets');
const ICONS = { up: '🟢', starting: '🟡', down: '🔴', looping: '🔁', unhealthy: '🟠' };
const AMBER = 0xf2b35b;
const RED = 0xd9534f;
const GREEN = 0x7fb069;
const ORANGE = 0xe88a46;
const FOG = 0x8a8ca0;
const FOOTER = 'Takumi Labs';

const ago = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;
const art = (name) => ({ attachment: path.join(ASSETS, name), name });

/** The live status board and /status: an embed with a picture of the village. */
function boardMessage({ services, dockerDown }, now = Date.now()) {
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

  const banner = `banner-${dockerDown ? 'fog' : problems ? 'dark' : 'calm'}.png`;
  return {
    embeds: [{
      title: '🏮 Lantern watch',
      description: `${headline}\n\n${body}`,
      color: dockerDown ? AMBER : problems ? RED : GREEN,
      image: { url: `attachment://${banner}` },
      footer: { text: `${FOOTER} · last checked` },
      timestamp: new Date(now).toISOString(),
    }],
    files: [art(banner)],
  };
}

const ALERTS = {
  down: { title: 'A house has gone dark', color: RED, text: (e) => `**${e.name}** stopped: ${e.detail}.` },
  looping: { title: 'A light keeps flickering', color: AMBER, text: (e) => `**${e.name}** keeps restarting.` },
  unhealthy: { title: 'Someone is feeling poorly', color: ORANGE, text: (e) => `**${e.name}** is running, but its health check is failing.` },
  recovered: { title: 'Lit again', color: GREEN, text: (e) => `**${e.name}** is back. The window is warm.` },
  'docker-down': { title: 'Fog on the water', color: FOG, text: (e) => `I cannot reach Docker: ${e.detail}.` },
  'docker-up': { title: 'The fog has lifted', color: GREEN, text: () => 'I can see Docker again.' },
};
const QUIET = new Set(['recovered', 'docker-up']);

/** One alert card. Problems ping the owner; recoveries stay quiet. */
function alertMessage(event, ownerId) {
  const alert = ALERTS[event.type];
  const ping = !QUIET.has(event.type);
  const icon = `alert-${event.type}.png`;
  // The ping has to sit outside the embed, and it is what phone notifications show.
  const subject = event.name ? `**${event.name}** needs you.` : 'I need you.';

  return {
    content: ping ? `<@${ownerId}> ${subject}` : '',
    embeds: [{
      title: alert.title,
      description: `${alert.text(event)}\n${ago(event.at)}`,
      color: alert.color,
      thumbnail: { url: `attachment://${icon}` },
      footer: { text: FOOTER },
      timestamp: new Date(event.at).toISOString(),
    }],
    files: [art(icon)],
    allowedMentions: { parse: [], users: ping ? [ownerId] : [] },
  };
}

/** The same message without pictures, for channels that do not allow files. */
function withoutArt({ files, embeds, ...rest }) {
  return { ...rest, embeds: embeds.map(({ image, thumbnail, ...embed }) => embed) };
}

module.exports = { boardMessage, alertMessage, withoutArt };
