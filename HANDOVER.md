# Turnover prompt: finish Lantern

Copy everything below the line into a new Claude session.

---

You are taking over **Lantern**, a Discord bot by **Takumi Labs** (I go by 匠 ¦ Takumi). Repo: https://github.com/Takumi-Labs-Dev/Lantern-Bot. The first half is built. Your job is the second half.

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
- `src/messages.js` board embed and alert text
- `src/commands.js` `/status`, `/forget` (owner only)
- `src/store.js` atomic JSON persistence
- `src/web.js` placeholder page and `/health` on port 8787
- `docker-compose.yml` Lantern plus `tecnativa/docker-socket-proxy` (CONTAINERS=1, POST=0)

## Done
Container watching, debounced alerts that ping me, recovery messages, self-editing status board, queued alerts across outages, `/status`, `/forget`, optional `HEARTBEAT_URL` ping, setup guide in README, 7 passing tests.

## Not yet verified
The tests use a fake Docker API and a fake Discord. The Docker image has **never been built or run** (the build machine could not pull images), and the bot has never connected to real Discord. **Start by walking me through the README setup and fixing whatever breaks.** Then confirm: stop one bot's container, see the ping within about a minute, start it, see the recovery.

## To build, in this order
1. **Pixel village dashboard** replacing the placeholder in `src/web.js`: password login (`DASHBOARD_PASSWORD` in `.env`, constant-time check, HttpOnly SameSite=Strict session cookie, rate-limited attempts; refuse to serve data if unset). One house per container, lit / flickering / dark by state, with name, detail and time since. Auto-refresh, works on a phone, no CDN needed.
2. **History** of state changes, shown on the dashboard (SQLite, or keep JSON if it stays small).
3. **`/logs name`** (last lines, ephemeral, owner only, truncated to Discord's limit, secrets redacted) and **`/restart name`** (owner only, confirm button). Restart needs write access through the proxy: enable only what restart requires (check the proxy's `ALLOW_RESTARTS` docs; do not just set POST=1). If you add a restart button on the dashboard, protect it against CSRF.
4. **Bot heartbeats**: `POST /beat/:name` with a shared secret; alert when a bot that has sent beats goes quiet. Give me the small snippet to add to my other bots, and the compose networking so they can reach Lantern. This catches frozen bots and, if needed, bots not running in Docker.
5. **Pixel assets**: lighthouse keeper avatar, houses, banner. Give me image generation prompts (I use Gemini) with exact sizes and filenames, plus placeholders until the art exists.
6. Optional: a small Windows PowerShell helper that reports laptop CPU, disk and battery to Lantern (a container cannot read these accurately).

## Rules to keep
- Owner-only for every command; never log or display tokens. Docker inspect output contains other bots' environment variables, so never send raw API responses to Discord or the browser.
- Never publish the socket proxy port.
- Ping only for problems, once per problem.
- Keep `monitor.js` free of network code and add tests for new logic.
