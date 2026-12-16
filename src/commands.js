'use strict';

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { boardEmbed } = require('./messages');

const definitions = [
  new SlashCommandBuilder().setName('status').setDescription('Check every house right now'),
  new SlashCommandBuilder()
    .setName('forget')
    .setDescription('Stop listing a container you removed on purpose')
    .addStringOption((o) => o.setName('name').setDescription('Container name').setRequired(true).setAutocomplete(true)),
].map((c) => c.toJSON());

async function handleInteraction(interaction, { config, watcher }) {
  const isOwner = interaction.user.id === config.ownerId;

  if (interaction.isAutocomplete()) {
    const typed = interaction.options.getFocused().toLowerCase();
    const names = isOwner ? Object.keys(watcher.state.services) : [];
    const matches = names.filter((n) => n.toLowerCase().includes(typed)).slice(0, 25);
    await interaction.respond(matches.map((n) => ({ name: n, value: n })));
    return;
  }
  if (!interaction.isChatInputCommand()) return;

  if (!isOwner) {
    await interaction.reply({ content: 'Only the keeper can do that.', flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (interaction.commandName === 'status') {
    await watcher.tick();
    await interaction.editReply({ embeds: [boardEmbed(watcher.state)] });
  } else if (interaction.commandName === 'forget') {
    const name = interaction.options.getString('name', true);
    const removed = await watcher.forget(name);
    await interaction.editReply(
      removed ? `Forgot **${name}**. If it still exists, it will return on the next check.` : 'I do not know that one.',
    );
  }
}

module.exports = { definitions, handleInteraction };
