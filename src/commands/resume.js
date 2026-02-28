const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { AudioPlayerStatus } = require('@discordjs/voice');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resume')
        .setDescription('Resume the paused song'),
    async execute(interaction) {
        const queue = interaction.client.musicQueue.get(interaction.guildId);
        const database = interaction.client.database;

        if (!queue) {
            return interaction.reply({ 
                content: '❌ Nothing is in the queue!', 
                ephemeral: true 
            });
        }

        if (queue.player.state.status !== AudioPlayerStatus.Paused) {
            return interaction.reply({ 
                content: '▶️ The music is not paused!', 
                ephemeral: true 
            });
        }

        queue.player.unpause();

        // Log activity
        database.logActivity(
            interaction.guildId,
            interaction.guild.name,
            interaction.user.id,
            interaction.user.tag,
            'song_resume',
            `Resumed: ${queue.songs[0]?.title || 'Unknown'}`
        );

        const embed = new EmbedBuilder()
            .setColor('#57f287')
            .setDescription('▶️ Resumed the music')
            .setTimestamp();

        interaction.reply({ embeds: [embed] });

        // Emit update
        if (interaction.client.io) {
            interaction.client.io.to(`guild:${interaction.guildId}`).emit('playerStateChange', {
                guildId: interaction.guildId,
                state: 'playing'
            });
        }
    },
};