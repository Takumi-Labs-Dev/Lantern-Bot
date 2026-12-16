'use strict';

// Renders the README pictures from demo data. Needs Playwright: node tools/screenshots.js
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startWeb } = require('../src/web');
const { boardMessage, alertMessage } = require('../src/messages');

const now = Date.now();
const house = (state, detail, minutes) => ({ state, detail, since: now - minutes * 60_000 });
const state = {
  dockerDown: false,
  checkedAt: now,
  services: {
    coffee: house('up', 'running', 42),
    ebisu: house('up', 'running', 310),
    inari: house('starting', 'starting up', 1),
    kage: house('up', 'running', 1500),
    raijin: house('down', 'exited (exit code 1)', 4),
    'toast-bot': house('looping', 'keeps restarting', 29),
    waffle: house('up', 'running', 15),
  },
};
const out = path.join(__dirname, '..', 'docs');

// A stand-in for how Discord lays out an embed. It is a preview, not Discord.
function embedHtml(message) {
  const [embed] = message.embeds;
  const picture = `data:image/png;base64,${fs.readFileSync(message.files[0].attachment).toString('base64')}`;
  const markdown = (text) => text
    .replace(/<t:(\d+):R>/g, (_, s) => `${Math.round((now / 1000 - s) / 60)} minutes ago`)
    .replace(/<@\d+>/g, '<span class="at">@you</span>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
  return `<div class="msg">${message.content ? `<p>${markdown(message.content)}</p>` : ''}
    <div class="embed" style="border-color:#${embed.color.toString(16).padStart(6, '0')}">
      ${embed.thumbnail ? `<img class="thumb" src="${picture}">` : ''}
      <h3>${embed.title}</h3><div>${markdown(embed.description)}</div>
      ${embed.image ? `<img class="wide" src="${picture}">` : ''}
      <small>${embed.footer.text}</small>
    </div></div>`;
}

const page = (body) => `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;padding:16px;background:#313338;color:#dbdee1;font:14px/1.45 sans-serif;width:520px}
  .msg{margin-bottom:14px}.msg p{margin:0 0 6px}.at{background:#3c4270;color:#c9cdfb;padding:0 3px;border-radius:3px}
  .embed{background:#2b2d31;border-left:4px solid;border-radius:4px;padding:12px 14px;overflow:hidden}
  h3{margin:0 0 6px;font-size:15px}.thumb{float:right;width:72px;margin-left:12px;image-rendering:pixelated}
  .wide{display:block;width:100%;margin-top:10px;border-radius:4px;image-rendering:pixelated}
  small{display:block;margin-top:8px;color:#949ba4}</style><body>${body}`;

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const server = startWeb({ password: 'demo-password', watcher: { state }, port: 8899 });
  const browser = await chromium.launch();
  const errors = [];
  const open = async (width, height) => {
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    tab.on('pageerror', (e) => errors.push(e.message));
    tab.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return tab;
  };

  const desktop = await open(1000, 700);
  await desktop.goto('http://127.0.0.1:8899');
  await desktop.screenshot({ path: path.join(out, 'login.png') });
  await desktop.fill('#password', 'demo-password');
  await desktop.click('button');
  await desktop.waitForSelector('.house');
  await desktop.screenshot({ path: path.join(out, 'dashboard.png'), fullPage: true });

  const phone = await open(390, 780);
  await phone.context().addCookies(await desktop.context().cookies());
  await phone.goto('http://127.0.0.1:8899');
  await phone.waitForSelector('.house');
  await phone.screenshot({ path: path.join(out, 'phone.png') });

  const discord = await open(552, 400);
  const at = now - 4 * 60_000;
  const previews = {
    'discord-board': embedHtml(boardMessage(state, now)),
    'discord-alerts': [
      { type: 'down', name: 'raijin', detail: 'exited (exit code 1)', at },
      { type: 'looping', name: 'toast-bot', at },
      { type: 'recovered', name: 'raijin', at },
    ].map((event) => embedHtml(alertMessage(event, '1'))).join(''),
  };
  for (const [name, body] of Object.entries(previews)) {
    await discord.setContent(page(body));
    await discord.locator('body').screenshot({ path: path.join(out, `${name}.png`) });
  }

  await browser.close();
  server.close();
  // The one expected error is the status check before signing in, if any.
  console.log('Page errors:', errors.length ? errors : 'none');
}

main();
