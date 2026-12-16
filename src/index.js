'use strict';

const { Client, Events, GatewayIntentBits } = require('discord.js');
const { loadConfig } = require('./config');
const { createStore } = require('./store');
const { createWatcher } = require('./watcher');
const { listContainers } = require('./docker');
const { definitions, handleInteraction } = require('./commands');
const { startWeb } = require('./web');

async function main() {
  const config = loadConfig();
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const watcher = createWatcher({ config, store: createStore(config.dataDir), client, listContainers });
  const server = startWeb({ password: config.dashboardPassword, watcher });
  let timer;

  async function cycle() {
    try {
      await watcher.tick();
      // Tell the outside uptime service we are alive, only while Discord is connected.
      if (config.heartbeatUrl && client.isReady()) {
        await fetch(config.heartbeatUrl, { signal: AbortSignal.timeout(10_000) });
      }
    } catch (error) {
      console.error('Check cycle failed:', error.message);
    }
    timer = setTimeout(cycle, config.intervalMs);
  }

  client.once(Events.ClientReady, async () => {
    console.log(`Lantern is lit as ${client.user.tag}`);
    try {
      await client.application.commands.set(definitions, config.guildId);
    } catch (error) {
      console.error('Could not register slash commands:', error.message);
    }
    cycle();
  });

  client.on(Events.InteractionCreate, (interaction) => {
    handleInteraction(interaction, { config, watcher }).catch((error) =>
      console.error('Command failed:', error.message),
    );
  });
  client.on(Events.Error, (error) => console.error('Discord error:', error.message));

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
      clearTimeout(timer);
      server.close();
      await client.destroy();
      process.exit(0);
    });
  }

  await client.login(config.token);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
