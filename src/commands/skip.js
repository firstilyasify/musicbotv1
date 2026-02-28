const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skip the current song'),
    async execute(interaction) {
        const queue = interaction.client.musicQueue.get(interaction.guildId);
        const database = interaction.client.database;

        if (!queue || !queue.playing) {
            return interaction.reply({ 
                content: '❌ Nothing is playing!', 
                ephemeral: true 
            });
        }

        const skippedSong = queue.songs[0];
        
        // Log skip activity
        database.logActivity(
            interaction.guildId,
            interaction.guild.name,
            interaction.user.id,
            interaction.user.tag,
            'song_skip',
            `Skipped: ${skippedSong?.title || 'Unknown'}`
        );

        queue.player.stop();

        const embed = new EmbedBuilder()
            .setColor('#fee75c')
            .setDescription(`⏭️ Skipped: **${skippedSong?.title || 'Unknown'}**`)
            .setTimestamp();

        interaction.reply({ embeds: [embed] });

        // Emit activity
        if (interaction.client.io) {
            interaction.client.io.emit('newActivity', {
                guild_id: interaction.guildId,
                guild_name: interaction.guild.name,
                user_name: interaction.user.tag,
                action: 'song_skip',
                details: `Skipped: ${skippedSong?.title || 'Unknown'}`,
                timeAgo: 'Just now'
            });
        }
    },
};