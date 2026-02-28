module.exports = {
    name: 'guildDelete',
    async execute(guild) {
        const client = guild.client;
        
        console.log(`❌ Left server: ${guild.name} (${guild.id})`);
        
        // Log activity
        client.database.logActivity(
            guild.id,
            guild.name,
            client.user.id,
            client.user.tag,
            'guild_leave',
            `Bot left server: ${guild.name}`
        );

        // Clean up music queue if exists
        if (client.musicQueue.has(guild.id)) {
            const queue = client.musicQueue.get(guild.id);
            if (queue.connection) {
                queue.connection.destroy();
            }
            client.musicQueue.delete(guild.id);
        }

        // Emit to dashboard
        if (client.io) {
            client.io.emit('statsUpdate', {
                servers: client.guilds.cache.size,
                totalSongsPlayed: client.database.getStat('total_songs_played'),
                uptime: Date.now() - client.startTime,
                activeVoiceConnections: client.musicQueue.size
            });
        }
    },
};