'use strict';

const REQUIRED = ['DISCORD_TOKEN', 'GUILD_ID', 'OWNER_ID', 'STATUS_CHANNEL_ID'];

function positiveInt(env, key, fallback, min = 1) {
  const raw = (env[key] || '').trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${key} must be a whole number of at least ${min}, got "${raw}"`);
  }
  return value;
}

/** Reads and validates settings, so mistakes fail loudly at startup. */
function loadConfig(env = process.env) {
  const missing = REQUIRED.filter((key) => !(env[key] || '').trim());
  if (missing.length) {
    throw new Error(`Missing settings in .env: ${missing.join(', ')}`);
  }
  const statusChannelId = env.STATUS_CHANNEL_ID.trim();

  return {
    token: env.DISCORD_TOKEN.trim(),
    guildId: env.GUILD_ID.trim(),
    ownerId: env.OWNER_ID.trim(),
    statusChannelId,
    alertChannelId: (env.ALERT_CHANNEL_ID || '').trim() || statusChannelId,
    intervalMs: positiveInt(env, 'CHECK_INTERVAL', 30, 10) * 1000,
    downAfter: positiveInt(env, 'DOWN_AFTER', 2),
    restartLimit: positiveInt(env, 'RESTART_LIMIT', 3),
    ignore: (env.IGNORE || '').split(',').map((s) => s.trim()).filter(Boolean),
    dockerApi: (env.DOCKER_API || 'http://docker-proxy:2375').replace(/\/+$/, ''),
    dataDir: env.DATA_DIR || './data',
    heartbeatUrl: (env.HEARTBEAT_URL || '').trim() || null,
    dashboardPassword: (env.DASHBOARD_PASSWORD || '').trim() || null,
  };
}

module.exports = { loadConfig };
