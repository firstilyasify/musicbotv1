module.exports = {
    name: 'guildCreate',
    async execute(guild) {
        const client = guild.client;
        
        console.log(`✅ Joined new server: ${guild.name} (${guild.id})`);
        
        // Log activity
        client.database.logActivity(
            guild.id,
            guild.name,
            client.user.id,
            client.user.tag,
            'guild_join',
            `Bot joined server: ${guild.name} (${guild.memberCount} members)`
        );

        // Emit to dashboard
        if (client.io) {
            client.io.emit('statsUpdate', {
                servers: client.guilds.cache.size,
                totalSongsPlayed: client.database.getStat('total_songs_played'),
                uptime: Date.now() - client.startTime,
                activeVoiceConnections: client.musicQueue.size
            });

            client.io.emit('newActivity', {
                guild_id: guild.id,
                guild_name: guild.name,
                action: 'guild_join',
                details: `Bot joined server: ${guild.name}`,
                timeAgo: 'Just now'
            });
        }
    },
};