const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { AudioPlayerStatus } = require('@discordjs/voice');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause the current song'),
    async execute(interaction) {
        const queue = interaction.client.musicQueue.get(interaction.guildId);
        const database = interaction.client.database;

        if (!queue || !queue.playing) {
            return interaction.reply({ 
                content: '❌ Nothing is playing!', 
                ephemeral: true 
            });
        }

        if (queue.player.state.status === AudioPlayerStatus.Paused) {
            return interaction.reply({ 
                content: '⏸️ The music is already paused!', 
                ephemeral: true 
            });
        }

        queue.player.pause();

        // Log activity
        database.logActivity(
            interaction.guildId,
            interaction.guild.name,
            interaction.user.id,
            interaction.user.tag,
            'song_pause',
            `Paused: ${queue.songs[0]?.title || 'Unknown'}`
        );

        const embed = new EmbedBuilder()
            .setColor('#fee75c')
            .setDescription('⏸️ Paused the music')
            .setTimestamp();

        interaction.reply({ embeds: [embed] });

        // Emit update
        if (interaction.client.io) {
            interaction.client.io.to(`guild:${interaction.guildId}`).emit('playerStateChange', {
                guildId: interaction.guildId,
                state: 'paused'
            });
        }
    },
};