'use strict';

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { boardMessage, withoutArt } = require('./messages');

const definitions = [
  new SlashCommandBuilder().setName('status').setDescription('Check every house right now'),
].map((c) => c.toJSON());

async function handleInteraction(interaction, { config, watcher }) {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({ content: 'Only the keeper can do that.', flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (interaction.commandName === 'status') {
    await watcher.tick();
    const message = boardMessage(watcher.state);
    // Slash command replies may be refused files in locked-down channels.
    try {
      await interaction.editReply(message);
    } catch (error) {
      if (error.code !== 50013) throw error;
      await interaction.editReply(withoutArt(message));
    }
  }
}

module.exports = { definitions, handleInteraction };
