# Turnover prompt: finish Lantern

Copy everything below the line into a new Claude session.

---

You are taking over **Lantern**, a Discord bot by **Takumi Labs** (I go by 匠 ¦ Takumi). Repo: https://github.com/Takumi-Labs-Dev/Lantern-Bot. The core, embeds, pixel art and dashboard are built. Your job is what is left.

## How I like to work
- Mentor-style, incremental build: complete runnable code with explanations.
- Ask me for the current version of a file before modifying it. If you have the repo open, pull the latest and confirm with me that nothing is uncommitted on my machine.
- Give me complete file replacements, not diffs.

## The project
- A lighthouse keeper that watches the Docker containers of my other bots, all on the same spare **Windows** laptop (Docker Desktop). My dev PC is Windows 11 with VS Code and PowerShell.
- Theme: cozy pixel art. Containers are houses; a lit window means healthy.
- The dashboard is used **at home only**, from other devices on my network. No internet exposure, no port forwarding.

## Stack and layout
Node 22, CommonJS, discord.js 14, built-in `http` and `fetch`, `node --test`, Docker Compose. State is a JSON file in a named volume.

- `src/index.js` startup and check loop
- `src/config.js` environment settings
- `src/docker.js` read-only Docker API client (skips Lantern's own compose project)
- `src/monitor.js` pure state logic: up, starting, down, looping, unhealthy
- `src/watcher.js` check cycle, alert queue, status board message
- `src/messages.js` board and alert embeds with pictures
- `src/commands.js` `/status` (owner only)
- `src/store.js` atomic JSON persistence
- `src/web.js`, `src/auth.js`, `src/public/` password-protected village dashboard and `/health` on port 8787
- `assets/` pixel art, drawn by `tools/make_art.py`; `docs/` screenshots from `tools/screenshots.js`
- `docker-compose.yml` Lantern plus `tecnativa/docker-socket-proxy` (CONTAINERS=1, POST=0)

## Done
Container watching, debounced alerts that ping me, recovery messages, self-editing status board, queued alerts across outages, `/status`, removed containers leaving the list silently, embeds with pixel art, the village dashboard with login, optional `HEARTBEAT_URL` ping, setup guide in README, 14 passing tests.

## Not yet verified
The tests use a fake Docker API and a fake Discord. Version 0.1 has run on my laptop and posted its board. The 0.2 changes (embeds with pictures, dashboard, new password prompt in `start-lantern.bat`) have **not** been built in Docker or run on Windows or real Discord. **Start by checking those with me.** Then confirm: stop one bot's container, see the ping within about a minute, start it, see the recovery.

## To build, in this order
1. **History** of state changes, shown on the dashboard (SQLite, or keep JSON if it stays small).
2. **`/logs name`** (last lines, ephemeral, owner only, truncated to Discord's limit, secrets redacted) and **`/restart name`** (owner only, confirm button). Restart needs write access through the proxy: enable only what restart requires (check the proxy's `ALLOW_RESTARTS` docs; do not just set POST=1). If you add a restart button on the dashboard, protect it against CSRF.
3. **Bot heartbeats**: `POST /beat/:name` with a shared secret; alert when a bot that has sent beats goes quiet. Give me the small snippet to add to my other bots, and the compose networking so they can reach Lantern.
4. Optional: a small Windows PowerShell helper that reports laptop CPU, disk and battery to Lantern (a container cannot read these accurately).

## Rules to keep
- Owner-only for every command; never log or display tokens. Docker inspect output contains other bots' environment variables, so never send raw API responses to Discord or the browser.
- Never publish the socket proxy port.
- Ping only for problems, once per problem.
- Keep `monitor.js` free of network code and add tests for new logic.
