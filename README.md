<p align="center">
  <img src="assets/avatar.png" width="128" alt="Lantern, a smiling little lantern">
</p>

<h1 align="center">🏮 Lantern</h1>

<p align="center">A cozy lighthouse keeper that watches the Docker containers on your spare laptop. By <b>Takumi Labs</b>.</p>

![Lantern in the keeper's room, with the lighthouse out the window](assets/banner.png)

## What it does

- **Status board:** one Discord message with a picture of the village, edited after every check
- **Alert cards:** an embed with its own pixel icon, and a ping, when a container stops, keeps restarting or fails its health check
- **Quiet recoveries:** a "Lit again" card with no ping
- **Village dashboard:** a password-protected page for your home network, one house per container
- **Tidy list:** removed containers disappear on the next check, with no ping
- Alerts are queued and resent if the internet drops
- `/status` (owner only)

## Screenshots

Made with demo data by `tools/screenshots.js`.

### Village dashboard

![The dashboard with one house per container](docs/dashboard.png)

| Sign in | On a phone |
| :---: | :---: |
| <img src="docs/login.png" width="480" alt="The sign-in page"> | <img src="docs/phone.png" width="240" alt="The dashboard on a phone"> |

### Discord

These are rendered previews of the embeds, not captures of the Discord app.

| Status board | Alerts |
| :---: | :---: |
| <img src="docs/discord-board.png" width="400" alt="Status board preview"> | <img src="docs/discord-alerts.png" width="400" alt="Alert card previews"> |

### Reading the village

| <img src="assets/house-lit.png" width="72" alt="Lit house"> | <img src="assets/house-flicker.png" width="72" alt="Flickering house"> | <img src="assets/house-dark.png" width="72" alt="Dark house"> |
| :---: | :---: | :---: |
| Running | Starting, restarting over and over, or unhealthy | Stopped |

## Setup on the Windows laptop

### 1. Create the Discord bot
1. Open <https://discord.com/developers/applications>, choose **New Application**, name it Lantern.
2. **Bot** tab: **Reset Token** and copy it. Keep it private.
3. **OAuth2 > URL Generator**: tick `bot` and `applications.commands`, then the permissions **View Channels**, **Send Messages**, **Embed Links**, **Attach Files** and **Read Message History**. Open the generated URL and add the bot to your server.
4. In Discord, turn on **User Settings > Advanced > Developer Mode**, then copy your server ID, your user ID and the channel IDs.

A private channel is best: the board lists your container names.

### 2. Start Lantern (PowerShell)
```powershell
git clone https://github.com/Takumi-Labs-Dev/Lantern-Bot.git
cd Lantern-Bot
Copy-Item .env.example .env
notepad .env          # fill in the values, including DASHBOARD_PASSWORD, then save
docker compose up -d --build
docker compose logs -f lantern
```
You should see `Lantern is lit as ...`. Press Ctrl+C to leave the logs; Lantern keeps running.

Or double-click `start-lantern.bat`, which asks for each value, including the dashboard password, and starts everything.

To update later: `git pull`, then double-click `start-lantern.bat` (or run `docker compose up -d --build`).

**Updating from 0.1:** give the bot **Attach Files** in your status and alert channels (Edit Channel > Permissions). Without it, messages still arrive but have no pictures. `/forget` is gone because removed containers now leave on their own.

### 3. Open the dashboard from another device
In PowerShell **as Administrator**:
```powershell
New-NetFirewallRule -DisplayName "Lantern" -Direction Inbound -Protocol TCP -LocalPort 8787 -Action Allow -Profile Private
ipconfig              # note the IPv4 Address of your Wi-Fi or Ethernet
```
Your home network must be set to **Private** in Windows settings. Then visit `http://THAT-IP:8787` from your phone or PC. Reserving that IP in your router keeps the address the same. Do not forward this port on your router.

The page asks for `DASHBOARD_PASSWORD`. If that is empty, the dashboard stays closed. Five wrong guesses lock sign-in for ten minutes. You are signed out when Lantern restarts. The page uses plain HTTP, so only use it on a network you trust.

### 4. Keep the laptop awake
- Docker Desktop > Settings > General: **Start Docker Desktop when you sign in**. It starts after sign-in, so after a reboot you need to sign in.
- Windows Settings > System > Power: set sleep to **Never** while plugged in, and set closing the lid to **Do nothing**.
- Your other bots need `restart: unless-stopped` in their compose files to come back after a reboot.

## Good to know
- Lantern can only see **Docker containers**. A bot started with plain `node` will not appear.
- If the laptop loses power or internet, Lantern cannot warn you. Set `HEARTBEAT_URL` to an outside uptime service (for example a Healthchecks.io check) to cover that.
- A bot that is frozen but still running looks healthy unless its container has a health check. Heartbeats are planned.
- To hide a container that still exists, add its name to `IGNORE` in `.env`.
- Docker access goes through a read-only proxy that only Lantern can reach. Never publish the proxy's port.

## Development
```powershell
npm install
npm test
python tools/make_art.py      # redraw the pixel art (needs Pillow)
node tools/screenshots.js     # retake the pictures above (needs Playwright)
```

Coming next: state history, `/logs`, `/restart` and bot heartbeats. See [HANDOVER.md](HANDOVER.md).
