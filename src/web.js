'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createAuth, SESSION_MS } = require('./auth');

const ASSETS = path.join(__dirname, '..', 'assets');
const PAGES = path.join(__dirname, 'public');
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html' };

const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
};

// Every file the server will hand out, so a request can never pick its own path.
function loadFiles() {
  const files = new Map();
  const add = (url, file) => files.set(url, { type: TYPES[path.extname(file)], body: fs.readFileSync(file) });
  for (const name of fs.readdirSync(ASSETS)) add(`/assets/${name}`, path.join(ASSETS, name));
  for (const name of ['app.css', 'app.js', 'login.js']) add(`/${name}`, path.join(PAGES, name));
  for (const name of ['login.html', 'village.html']) add(name, path.join(PAGES, name));
  return files;
}

function send(res, status, type, body, extra = {}) {
  res.writeHead(status, { ...HEADERS, 'content-type': type, ...extra });
  res.end(body);
}
const json = (res, status, data, extra) => send(res, status, 'application/json', JSON.stringify(data), extra);

function readBody(req, limit = 2048) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) {
        reject(new Error('too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

const sessionToken = (req) => /(?:^|;\s*)lantern=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
const cookie = (value, seconds) => `lantern=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${seconds}`;

/** Only what the page needs. Container ids and raw Docker data stay inside. */
function villageData({ services, dockerDown, checkedAt }) {
  return {
    dockerDown,
    checkedAt: checkedAt ?? null,
    houses: Object.entries(services)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, s]) => ({ name, state: s.state, detail: s.detail, since: s.since })),
  };
}

/** The dashboard: a login page, then the village. For your home network only. */
function startWeb({ password = null, watcher, port = 8787 }) {
  const auth = createAuth(password);
  const files = loadFiles();
  const sendFile = (res, key) => send(res, 200, files.get(key).type, files.get(key).body);

  async function handle(req, res) {
    const url = req.url.split('?')[0];
    const loggedIn = auth.isValid(sessionToken(req));

    if (req.method === 'GET') {
      if (url === '/health') return json(res, 200, { ok: true });
      if (url === '/') return sendFile(res, loggedIn ? 'village.html' : 'login.html');
      if (url === '/api/status') {
        return loggedIn ? json(res, 200, villageData(watcher.state)) : json(res, 401, { error: 'Please sign in.' });
      }
      if (url.startsWith('/') && files.has(url)) return sendFile(res, url);
    }

    if (req.method === 'POST' && url === '/login') {
      const address = req.socket.remoteAddress;
      if (!auth.enabled) return json(res, 503, { error: 'Set DASHBOARD_PASSWORD in .env, then restart Lantern.' });
      if (auth.isLocked(address)) return json(res, 429, { error: 'Too many tries. Wait ten minutes.' });
      // Requiring JSON means other websites cannot post this form for you.
      if (!(req.headers['content-type'] || '').startsWith('application/json')) {
        return json(res, 415, { error: 'Send JSON.' });
      }
      let attempt;
      try {
        attempt = String(JSON.parse(await readBody(req)).password ?? '');
      } catch {
        return json(res, 400, { error: 'Bad request.' });
      }
      const token = auth.login(attempt, address);
      if (!token) return json(res, 401, { error: 'That is not the password.' });
      return json(res, 200, { ok: true }, { 'set-cookie': cookie(token, SESSION_MS / 1000) });
    }

    if (req.method === 'POST' && url === '/logout') {
      auth.logout(sessionToken(req));
      return json(res, 200, { ok: true }, { 'set-cookie': cookie('', 0) });
    }

    return send(res, 404, 'text/plain', 'Not found');
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error('Web request failed:', error.message);
      if (!res.headersSent) json(res, 500, { error: 'Something went wrong.' });
    });
  });
  server.listen(port, '0.0.0.0');
  return server;
}

module.exports = { startWeb };
