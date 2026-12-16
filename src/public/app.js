'use strict';

const REFRESH_MS = 5000;
const BAD = ['down', 'looping', 'unhealthy'];
const HOUSE = { up: 'lit', starting: 'flicker', looping: 'flicker', unhealthy: 'flicker', down: 'dark' };
const LABEL = { up: 'Lit', starting: 'Waking', looping: 'Flickering', unhealthy: 'Poorly', down: 'Dark' };

const $ = (id) => document.getElementById(id);

function ago(ms) {
  const seconds = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

// textContent only: container names are never treated as HTML.
function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function houseCard(house) {
  const card = element('li', `house ${house.state}`);
  const picture = element('img', 'sprite');
  picture.src = `/assets/house-${HOUSE[house.state]}.png`;
  picture.alt = '';
  card.append(
    picture,
    element('h2', '', house.name),
    element('p', 'state', LABEL[house.state]),
    element('p', 'detail', `${house.detail} · ${ago(house.since)}`),
  );
  return card;
}

function draw({ houses, dockerDown, checkedAt }) {
  const dark = houses.filter((h) => BAD.includes(h.state)).length;
  let headline = 'All windows are lit. Rest easy.';
  if (!houses.length) headline = 'No houses to watch yet.';
  if (dark) headline = `${dark} ${dark === 1 ? 'house has' : 'houses have'} gone dark.`;
  if (dockerDown) headline = 'The fog is thick: I cannot reach Docker. This may be stale.';

  $('headline').textContent = headline;
  const banner = `/assets/banner-${dockerDown ? 'fog' : dark ? 'dark' : 'calm'}.png`;
  if ($('banner').getAttribute('src') !== banner) $('banner').src = banner;
  $('checked').textContent = checkedAt ? `Last checked ${ago(checkedAt)} ago` : 'Waiting for the first check…';
  $('houses').replaceChildren(...houses.map(houseCard));
}

async function refresh() {
  try {
    const res = await fetch('/api/status');
    if (res.status === 401) return location.reload();
    draw(await res.json());
  } catch {
    $('headline').textContent = 'Cannot reach Lantern. Is the laptop awake?';
  }
  setTimeout(refresh, REFRESH_MS);
}

$('logout').addEventListener('click', async () => {
  await fetch('/logout', { method: 'POST' });
  location.reload();
});

refresh();
