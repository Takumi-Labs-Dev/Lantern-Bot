'use strict';

const http = require('node:http');

/**
 * Small web server. For now it proves the laptop is reachable from your network;
 * the pixel dashboard will replace the placeholder page. It deliberately shows
 * no container data until there is a login.
 */
function startWeb(port = 8787) {
  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    } else if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Lantern</title><body style="font-family:monospace;background:#1d2238;color:#f2d9a0;text-align:center;padding:3em">🏮 The lantern is lit. The village dashboard is coming soon.</body>');
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  server.listen(port, '0.0.0.0');
  return server;
}

module.exports = { startWeb };
