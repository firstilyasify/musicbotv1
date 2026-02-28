const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stop the music and clear the queue'),
    async execute(interaction) {
        const queue = interaction.client.musicQueue.get(interaction.guildId);
        const database = interaction.client.database;

        if (!queue) {
            return interaction.reply({ 
                content: '❌ Nothing is playing!', 
                ephemeral: true 
            });
        }

        const songsCleared = queue.songs.length;

        // Log stop activity
        database.logActivity(
            interaction.guildId,
            interaction.guild.name,
            interaction.user.id,
            interaction.user.tag,
            'queue_stop',
            `Stopped playback and cleared ${songsCleared} songs`
        );

        queue.songs = [];
        queue.player.stop();
        queue.connection.destroy();
        interaction.client.musicQueue.delete(interaction.guildId);
        
        const embed = new EmbedBuilder()
            .setColor('#ed4245')
            .setDescription(`⏹️ Stopped the music and cleared **${songsCleared}** songs from the queue`)
            .setTimestamp();

        interaction.reply({ embeds: [embed] });

        // Emit updates
        if (interaction.client.io) {
            interaction.client.io.to(`guild:${interaction.guildId}`).emit('queueUpdate', {
                guildId: interaction.guildId,
                songs: [],
                playing: false
            });

            interaction.client.io.emit('newActivity', {
                guild_id: interaction.guildId,
                guild_name: interaction.guild.name,
                user_name: interaction.user.tag,
                action: 'queue_stop',
                details: `Stopped playback and cleared ${songsCleared} songs`,
                timeAgo: 'Just now'
            });

            interaction.client.io.emit('statsUpdate', {
                servers: interaction.client.guilds.cache.size,
                totalSongsPlayed: database.getStat('total_songs_played'),
                uptime: Date.now() - interaction.client.startTime,
                activeVoiceConnections: interaction.client.musicQueue.size
            });
        }
    },
};