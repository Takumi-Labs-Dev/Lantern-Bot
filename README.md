# 🏮 Lantern

A cozy lighthouse keeper that watches the Docker containers on your spare laptop. By **Takumi Labs**.

## What works now

- Live status board: one message in your chosen channel, edited after every check
- Pings you when a container stops, is removed, keeps restarting or fails its health check
- Quiet "lit again" message on recovery
- Alerts are queued and resent if the internet drops
- `/status` and `/forget` (owner only)
- A placeholder web page, reachable from your home network

Coming next: the pixel village dashboard with login, `/logs`, `/restart`, bot heartbeats and pixel art. See [HANDOVER.md](HANDOVER.md).

## Setup on the Windows laptop

### 1. Create the Discord bot
1. Open <https://discord.com/developers/applications>, choose **New Application**, name it Lantern.
2. **Bot** tab: **Reset Token** and copy it. Keep it private.
3. **OAuth2 > URL Generator**: tick `bot` and `applications.commands`, then the permissions **View Channels**, **Send Messages**, **Embed Links** and **Read Message History**. Open the generated URL and add the bot to your server.
4. In Discord, turn on **User Settings > Advanced > Developer Mode**, then copy your server ID, your user ID and the channel IDs.

A private channel is best: the board lists your container names.

### 2. Start Lantern (PowerShell)
```powershell
git clone https://github.com/Takumi-Labs-Dev/Lantern-Bot.git
cd Lantern-Bot
Copy-Item .env.example .env
notepad .env          # fill in the values, then save
docker compose up -d --build
docker compose logs -f lantern
```
You should see `Lantern is lit as ...`. Press Ctrl+C to leave the logs; Lantern keeps running.

To update later: `git pull` then `docker compose up -d --build`.

### 3. Open the page from another device
In PowerShell **as Administrator**:
```powershell
New-NetFirewallRule -DisplayName "Lantern" -Direction Inbound -Protocol TCP -LocalPort 8787 -Action Allow -Profile Private
ipconfig              # note the IPv4 Address of your Wi-Fi or Ethernet
```
Your home network must be set to **Private** in Windows settings. Then visit `http://THAT-IP:8787` from your phone or PC. Reserving that IP in your router keeps the address the same. Do not forward this port on your router.

### 4. Keep the laptop awake
- Docker Desktop > Settings > General: **Start Docker Desktop when you sign in**. It starts after sign-in, so after a reboot you need to sign in.
- Windows Settings > System > Power: set sleep to **Never** while plugged in, and set closing the lid to **Do nothing**.
- Your other bots need `restart: unless-stopped` in their compose files to come back after a reboot.

## Good to know
- Lantern can only see **Docker containers**. A bot started with plain `node` will not appear.
- If the laptop loses power or internet, Lantern cannot warn you. Set `HEARTBEAT_URL` to an outside uptime service (for example a Healthchecks.io check) to cover that.
- A bot that is frozen but still running looks healthy unless its container has a health check. Heartbeats are planned.
- Docker access goes through a read-only proxy that only Lantern can reach. Never publish the proxy's port.

## Development
```powershell
npm install
npm test
```
